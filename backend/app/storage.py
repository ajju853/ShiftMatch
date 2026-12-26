"""Object-storage abstraction (Phase 9).

Selection by env (STORAGE_PROVIDER):
- "local" (default, dev): disk under backend/uploads/, served at /uploads.
- "s3": S3-shaped adapter (SigV4-signed PUT via httpx; works with AWS S3
  and S3-compatible endpoints). Env: S3_BUCKET, S3_REGION, S3_ENDPOINT
  (optional, for compatible stores), S3_ACCESS_KEY_ID,
  S3_SECRET_ACCESS_KEY, S3_PUBLIC_BASE_URL (optional CDN/public prefix).
  Real activation documented in docs/integrations/PHASE9_INTEGRATIONS.md.
  Tests inject a mocked transport; no real call without env config.

Photo uploads are metadata-stripped before save (strip_image_metadata):
EXIF/XMP/text chunks removed pure-Python (JPEG APP1, PNG eXIf/tEXt/iTXt/
zTXt, WebP EXIF/XMP chunks), so no Pillow dependency is required. If
Pillow is installed it is NOT needed; the byte-level stripper is
deterministic and unit-tested. Magic bytes are validated against the
declared content type.
"""
import hashlib
import hmac
import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Protocol
from urllib.parse import quote

import httpx

from .config import get_settings

settings = get_settings()

ALLOWED_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

_MAGIC = {
    "image/jpeg": lambda d: d[:3] == b"\xff\xd8\xff",
    "image/png": lambda d: d[:8] == b"\x89PNG\r\n\x1a\n",
    "image/webp": lambda d: d[:4] == b"RIFF" and d[8:12] == b"WEBP",
}


def validate_image_magic(content_type: str, data: bytes) -> bool:
    check = _MAGIC.get(content_type)
    return bool(check and len(data) >= 12 and check(data))


def _strip_jpeg(data: bytes) -> bytes:
    # Walk marker segments; drop APP1 (EXIF/XMP). Keep everything from SOS on.
    if data[:2] != b"\xff\xd8":
        return data
    out = bytearray(data[:2])
    i = 2
    while i + 4 <= len(data):
        if data[i] != 0xFF:
            break
        marker = data[i + 1]
        if marker == 0xDA:  # SOS: scan data until EOI; drop any trailing
            # payload appended after FFD9 (polyglot / stored-XSS carrier).
            scan = data[i:]
            eoi = scan.find(b"\xff\xd9", 2)
            out += scan[:eoi + 2] if eoi != -1 else scan
            return bytes(out)
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            out += data[i:i + 2]
            i += 2
            continue
        seg_len = int.from_bytes(data[i + 2:i + 4], "big")
        if seg_len < 2 or i + 2 + seg_len > len(data):
            break
        # BH-38: drop ALL APPn except APP0/JFIF and COM comments — APP13/
        # APP2/COM can carry EXIF, IPTC and free-text payloads too.
        if marker == 0xE0:
            out += data[i:i + 2 + seg_len]
        i += 2 + seg_len
    out += data[i:]
    return bytes(out)


def _strip_png(data: bytes) -> bytes:
    drop = {b"eXIf", b"tEXt", b"iTXt", b"zTXt"}
    out = bytearray(data[:8])
    i = 8
    while i + 8 <= len(data):
        length = int.from_bytes(data[i:i + 4], "big")
        ctype = data[i + 4:i + 8]
        end = i + 12 + length
        if end > len(data):
            break
        if ctype not in drop:
            out += data[i:end]
        i = end
        if ctype == b"IEND":
            break
    return bytes(out)


def _strip_webp(data: bytes) -> bytes:
    # Allowlist image chunks only; EXIF/XMP/ICCP/unknown chunks dropped.
    keep = {b"VP8 ", b"VP8L", b"VP8X", b"ALPH", b"ANIM", b"ANMF"}
    chunks = bytearray()
    i = 12
    while i + 8 <= len(data):
        ctype = data[i:i + 4]
        length = int.from_bytes(data[i + 4:i + 8], "little")
        end = i + 8 + length + (length % 2)
        if end > len(data):
            break
        if ctype in keep:
            chunks += data[i:end]
        i = end
    riff_size = 4 + len(chunks)
    return b"RIFF" + riff_size.to_bytes(4, "little") + b"WEBP" + bytes(chunks)


def strip_image_metadata(content_type: str, data: bytes) -> bytes:
    """Remove EXIF/XMP/text metadata. Raises ValueError on bad magic."""
    if not validate_image_magic(content_type, data):
        raise ValueError("File content does not match declared image type")
    # BH-38: magic bytes alone accepted truncated/corrupt images (stored
    # broken avatars). Require minimal structural completeness.
    if content_type == "image/png" and (
            data[12:16] != b"IHDR" or b"IEND" not in data[16:]):
        raise ValueError("Truncated PNG")
    if content_type == "image/jpeg" and b"\xff\xda" not in data:
        raise ValueError("Truncated JPEG (no scan data)")
    if content_type == "image/webp" and not any(
            c in data for c in (b"VP8 ", b"VP8L", b"VP8X")):
        raise ValueError("Truncated WebP")
    if content_type == "image/jpeg":
        return _strip_jpeg(data)
    if content_type == "image/png":
        return _strip_png(data)
    return _strip_webp(data)


class StorageAdapter(Protocol):
    name: str

    def save(self, user_id: str, content_type: str, data: bytes) -> str:
        """File save karke public URL/path return karo."""
        ...


class LocalStorageAdapter:
    name = "local"

    def __init__(self, base_dir: str | None = None):
        self.base = Path(base_dir or settings.upload_dir)

    def save(self, user_id: str, content_type: str, data: bytes) -> str:
        ext = ALLOWED_TYPES[content_type]
        self.base.mkdir(parents=True, exist_ok=True)
        filename = f"{user_id}_{secrets.token_hex(6)}{ext}"
        (self.base / filename).write_bytes(data)
        return f"/uploads/{filename}"


class S3StorageAdapter:
    """S3-shaped adapter: SigV4 PUT object. `client` injectable for tests."""

    name = "s3"

    def __init__(self, bucket: str, region: str = "ap-south-1",
                 endpoint: str = "", access_key_id: str = "",
                 secret_access_key: str = "", public_base_url: str = "",
                 client: httpx.Client | None = None, timeout: float = 30.0):
        self.bucket = bucket
        self.region = region or "ap-south-1"
        self.endpoint = endpoint.rstrip("/")
        self.access_key_id = access_key_id
        self.secret_access_key = secret_access_key
        self.public_base_url = public_base_url.rstrip("/")
        self._client = client
        self.timeout = timeout

    def _object_url(self, key: str) -> str:
        if self.endpoint:
            return f"{self.endpoint}/{self.bucket}/{quote(key)}"
        return f"https://{self.bucket}.s3.{self.region}.amazonaws.com/{quote(key)}"

    def _sign(self, method: str, url: str, payload: bytes,
              content_type: str) -> dict:
        from urllib.parse import urlparse
        parsed = urlparse(url)
        now = datetime.now(timezone.utc)
        amz_date = now.strftime("%Y%m%dT%H%M%SZ")
        date_stamp = now.strftime("%Y%m%d")
        payload_hash = hashlib.sha256(payload).hexdigest()
        headers = {
            "content-type": content_type,
            "host": parsed.netloc,
            "x-amz-content-sha256": payload_hash,
            "x-amz-date": amz_date,
        }
        signed_headers = ";".join(sorted(headers))
        canonical_headers = "".join(f"{k}:{headers[k]}\n" for k in sorted(headers))
        canonical_request = "\n".join([
            method, parsed.path or "/", "", canonical_headers,
            signed_headers, payload_hash])
        scope = f"{date_stamp}/{self.region}/s3/aws4_request"
        string_to_sign = "\n".join([
            "AWS4-HMAC-SHA256", amz_date, scope,
            hashlib.sha256(canonical_request.encode()).hexdigest()])

        def _hmac(key: bytes, msg: str) -> bytes:
            return hmac.new(key, msg.encode(), hashlib.sha256).digest()

        k_date = _hmac(("AWS4" + self.secret_access_key).encode(), date_stamp)
        k_region = _hmac(k_date, self.region)
        k_service = _hmac(k_region, "s3")
        k_signing = _hmac(k_service, "aws4_request")
        signature = hmac.new(k_signing, string_to_sign.encode(),
                             hashlib.sha256).hexdigest()
        return {
            "Authorization": (
                f"AWS4-HMAC-SHA256 Credential={self.access_key_id}/{scope}, "
                f"SignedHeaders={signed_headers}, Signature={signature}"),
            "Content-Type": content_type,
            "x-amz-content-sha256": payload_hash,
            "x-amz-date": amz_date,
        }

    def save(self, user_id: str, content_type: str, data: bytes) -> str:
        if not (self.bucket and self.access_key_id and self.secret_access_key):
            raise RuntimeError(
                "S3 storage not configured: set S3_BUCKET, S3_ACCESS_KEY_ID, "
                "S3_SECRET_ACCESS_KEY (see docs/integrations/PHASE9_INTEGRATIONS.md)")
        ext = ALLOWED_TYPES[content_type]
        key = f"photos/{user_id}_{secrets.token_hex(6)}{ext}"
        url = self._object_url(key)
        headers = self._sign("PUT", url, data, content_type)
        if self._client is not None:
            resp = self._client.put(url, content=data, headers=headers)
        else:
            resp = httpx.put(url, content=data, headers=headers,
                             timeout=self.timeout)
        resp.raise_for_status()
        if self.public_base_url:
            return f"{self.public_base_url}/{key}"
        return url


def get_storage(settings_override=None) -> StorageAdapter:
    s = settings_override or settings
    provider = (getattr(s, "storage_provider", "local") or "local").lower()
    if provider == "s3":
        return S3StorageAdapter(
            bucket=getattr(s, "s3_bucket", ""),
            region=getattr(s, "s3_region", "ap-south-1"),
            endpoint=getattr(s, "s3_endpoint", ""),
            access_key_id=getattr(s, "s3_access_key_id", ""),
            secret_access_key=getattr(s, "s3_secret_access_key", ""),
            public_base_url=getattr(s, "s3_public_base_url", ""),
        )
    return LocalStorageAdapter()
