"""Geolocation utilities (Phase 9): haversine + Pune area centroids.

Privacy rule: pre-match, a worker sees area/city only. `distance_km` in the
feed is the distance to the AREA CENTROID (approximate, corridor-level),
never to the shift's exact lat/lng, so it cannot be used to triangulate
the venue. Exact shift coordinates are revealed only to the owning
employer, admin, and a worker whose match was accepted.
"""
import math

# Approximate area centroids (lat, lng) for Pune corridors. Deliberately
# coarse public knowledge of neighbourhood centres, not venue locations.
AREA_CENTROIDS: dict[str, tuple[float, float]] = {
    "baner": (18.5590, 73.7868),
    "balewadi": (18.5789, 73.7739),
    "aundh": (18.5626, 73.8077),
    "hinjewadi": (18.5912, 73.7389),
    "wakad": (18.5987, 73.7609),
    "bavdhan": (18.5100, 73.7650),
    "kothrud": (18.5074, 73.8077),
    "shivajinagar": (18.5314, 73.8446),
    "camp": (18.5129, 73.8797),
    "koregaon park": (18.5362, 73.8930),
    "viman nagar": (18.5679, 73.9143),
    "kharadi": (18.5515, 73.9345),
    "magarpatta": (18.5150, 73.9260),
    "hadapsar": (18.5089, 73.9259),
    "swargate": (18.5018, 73.8636),
    "katraj": (18.4529, 73.8678),
    "wagholi": (18.5800, 73.9780),
    "undri": (18.4510, 73.8990),
    "pimpri": (18.6298, 73.7997),
    "chinchwad": (18.6298, 73.7820),
    "pune station": (18.5289, 73.8744),
    "deccan": (18.5165, 73.8412),
    "sinhagad road": (18.4700, 73.8300),
    "kondhwa": (18.4780, 73.8870),
    "yerwada": (18.5520, 73.8790),
    "magarpatta city": (18.5150, 73.9260),
    "koregaon": (18.5362, 73.8930),
}


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in km."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def centroid_for_area(area: str | None) -> tuple[float, float] | None:
    """Exact (case-insensitive) area match, else longest centroid name that
    appears inside the area string (e.g. 'Baner High Street' -> baner)."""
    if not area:
        return None
    key = area.strip().lower()
    if key in AREA_CENTROIDS:
        return AREA_CENTROIDS[key]
    matches = [name for name in AREA_CENTROIDS if name in key]
    if not matches:
        return None
    return AREA_CENTROIDS[max(matches, key=len)]


def distance_to_area_km(lat: float | None, lng: float | None,
                        area: str | None) -> float | None:
    """Area-level distance (1 decimal) or None when worker location or the
    area centroid is unknown. Never uses exact venue coordinates."""
    if lat is None or lng is None:
        return None
    centroid = centroid_for_area(area)
    if centroid is None:
        return None
    return round(haversine_km(lat, lng, centroid[0], centroid[1]), 1)


def coarse_coord(value: float) -> float:
    """Round a coordinate to ~111 m precision (3 decimals) for check-in
    location stored with worker consent. Never store exact GPS."""
    return round(value, 3)
