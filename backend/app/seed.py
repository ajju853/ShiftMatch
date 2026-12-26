"""Seed data: fictional Pune demo data taaki app/admin metrics khaali na lagein.

Chalao:  .venv/bin/python -m app.seed
- Idempotent: dobara chalane par duplicate nahi banta (phone/seed_key se pehchan).
- ENV=prod par refuse karta hai.
- Saare naam/phone fictional hain (+91 98xxxxxxxx style), is_seed=True mark hai.
- Admin: ADMIN_PHONE env se, warna fictional default +919800009999 (sirf dev).
"""
import random
import sys
from datetime import date, time, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .database import Base, SessionLocal, engine
from .models import (Dispute, Fee, FeeStatus, Match, MatchStatus, Message,
                     Notification, Rating, Role, Shift, ShiftCategory,
                     ShiftStatus, Swipe, SwipeAction, User)
from .notify import create_notification
from .timeutil import today_ist

settings = get_settings()

AREAS = ["Baner", "Hinjewadi", "Wakad", "Koregaon Park", "Viman Nagar", "Kharadi"]
WORKER_NAMES = [
    "Aarav Patil", "Sneha Deshmukh", "Rohan Jadhav", "Priya Shinde", "Kiran Pawar",
    "Anjali More", "Vikram Chavan", "Pooja Kale", "Sagar Bhosale", "Neha Kadam",
    "Amit Gaikwad", "Rutuja Mane", "Nikhil Thorat", "Shruti Salunke", "Pranav Wagh",
    "Kavita Ingale", "Omkar Dhumal", "Divya Raut", "Yash Kamble", "Monika Sutar",
    "Harshad Lokhande", "Tejaswi Bhandari", "Suraj Ghorpade", "Ishita Nalawade",
    "Akash Sonawane", "Manasi Chorge", "Rahul Phadtare", "Vaishnavi Kendre",
    "Sandeep Ahire", "Pallavi Zende", "Gaurav Misal", "Nikita Barge",
]
EMPLOYERS = [
    ("Pune Events Co", "agency"), ("Baner Brew Cafe", "cafe"),
    ("Westside Activations", "agency"), ("KP Social Kitchen", "cafe"),
    ("Hinjewadi MICE Group", "agency"), ("Viman Nagar Banquets", "event_hospitality"),
    ("Wakad Mall Promotions", "agency"), ("Kharadi Corporate Events", "agency"),
    ("The Daily Grind Pune", "cafe"), ("Skyline Hospitality", "event_hospitality"),
    ("Aundh Brand Studio", "agency"), ("East Pune Caterers", "event_hospitality"),
]
CATEGORIES = [ShiftCategory.promoter, ShiftCategory.usher,
              ShiftCategory.event_hospitality, ShiftCategory.cafe]
TITLES = {
    ShiftCategory.promoter: ["Mall brand promoter", "Product sampling promoter",
                             "Store launch promoter", "Festive offer promoter"],
    ShiftCategory.usher: ["Conference usher", "Wedding guest usher",
                           "Exhibition usher", "Concert entry usher"],
    ShiftCategory.event_hospitality: ["Banquet service staff", "Corporate event host",
                                       "Wedding hospitality crew", "Buffet counter staff"],
    ShiftCategory.cafe: ["Cafe counter staff", "Weekend barista help",
                         "Cafe service staff", "Bakery counter assistant"],
}
SKILLS = {
    ShiftCategory.promoter: ["promoter", "sales", "english"],
    ShiftCategory.usher: ["usher", "crowd management", "english"],
    ShiftCategory.event_hospitality: ["hospitality", "food service", "english"],
    ShiftCategory.cafe: ["cafe", "barista", "billing"],
}
LANGUAGES = [["hindi", "marathi"], ["hindi", "english"], ["marathi", "english"],
             ["hindi", "marathi", "english"]]


def _get_or_create_user(db: Session, phone: str, role: Role, **fields) -> tuple[User, bool]:
    user = db.scalar(select(User).where(User.phone == phone))
    if user is not None:
        # BH-25: never hijack a real account that happens to use a seed
        # phone (seed shifts/matches would attach to a real person).
        if not user.is_seed:
            raise SystemExit(
                f"Seed refuses: {phone} belongs to a real (non-seed) account")
        return user, False
    user = User(phone=phone, role=role, is_seed=True, **fields)
    db.add(user)
    db.flush()
    return user, True


def seed(db: Session) -> dict:
    if settings.env == "prod":
        raise SystemExit("Seed refuses to run with ENV=prod")
    rng = random.Random(42)  # deterministic
    today = today_ist()  # IST calendar (GAP-001)

    admin_phone = settings.admin_phone or "+919800009999"
    admin, _ = _get_or_create_user(db, admin_phone, Role.admin,
                                   name="ShiftMatch Admin (seed)", city="Pune")

    workers = []
    for i, name in enumerate(WORKER_NAMES):
        category = CATEGORIES[i % len(CATEGORIES)]
        user, _ = _get_or_create_user(
            db, f"+91980000{i + 1:04d}", Role.worker, name=name, city="Pune",
            area=AREAS[i % len(AREAS)], skills=SKILLS[category] + ["hindi"],
            languages=LANGUAGES[i % len(LANGUAGES)],
            expected_day_rate_inr=900 + (i % 8) * 150,
            photo_url=f"https://i.pravatar.cc/150?img={i + 1}",
        )
        workers.append(user)

    employers = []
    for i, (business, btype) in enumerate(EMPLOYERS):
        user, _ = _get_or_create_user(
            db, f"+91981000{i + 1:04d}", Role.employer, name=f"Owner {i + 1} (seed)",
            city="Pune", area=AREAS[i % len(AREAS)], business_name=business,
            business_type=btype, is_verified=(i % 3 != 2),
            photo_url=f"https://i.pravatar.cc/150?img={40 + i}",
        )
        employers.append(user)
    db.flush()

    shifts = []
    for i in range(56):
        employer = employers[i % len(employers)]
        category = CATEGORIES[i % len(CATEGORIES)]
        # Kuch shifts past me (attended/fees ke liye), zyada future me
        day_offset = -10 + i if i < 14 else (i - 13)
        shift_date = today + timedelta(days=day_offset)
        start_hour = [9, 10, 11, 16, 17][i % 5]
        seed_key = f"seed-shift-{i + 1}"
        shift = db.scalar(select(Shift).where(Shift.seed_key == seed_key))
        if shift is None:
            shift = Shift(
                employer_id=employer.id, seed_key=seed_key,
                title=TITLES[category][i % len(TITLES[category])],
                category=category,
                description=f"Seed shift: {category.value} kaam, {AREAS[i % len(AREAS)]}, Pune.",
                date=shift_date, start_time=time(start_hour, 0),
                end_time=time(start_hour + 6, 0), city="Pune",
                area=AREAS[i % len(AREAS)], pay_inr=800 + (i % 18) * 100,
                slots=1 + (i % 4), required_skills=SKILLS[category][:2],
                language=["hindi", "marathi", "english"][i % 3],
                status=ShiftStatus.open,
            )
            db.add(shift)
            db.flush()
        shifts.append(shift)

    # Swipes + matches: har shift par kuch workers, statuses ghumte hue
    status_cycle = [MatchStatus.pending_employer, MatchStatus.matched,
                    MatchStatus.confirmed, MatchStatus.standby,
                    MatchStatus.pending_employer, MatchStatus.matched]
    matches: list[Match] = []
    for i, shift in enumerate(shifts):
        for j in range(3):
            worker = workers[(i * 3 + j) % len(workers)]
            if db.scalar(select(Swipe).where(Swipe.worker_id == worker.id,
                                             Swipe.shift_id == shift.id)) is None:
                db.add(Swipe(worker_id=worker.id, shift_id=shift.id,
                             action=SwipeAction.super_like if j == 0 else SwipeAction.like))
            match = db.scalar(select(Match).where(Match.worker_id == worker.id,
                                                  Match.shift_id == shift.id))
            if match is None:
                if shift.date < today:
                    status = MatchStatus.attended if j < 2 else MatchStatus.no_show
                else:
                    status = status_cycle[(i + j) % len(status_cycle)]
                match = Match(shift_id=shift.id, worker_id=worker.id,
                              employer_id=shift.employer_id, status=status,
                              score=round(rng.uniform(55, 98), 1),
                              super_like=(j == 0),
                              standby_position=None)
                db.add(match)
                db.flush()
            matches.append(match)
    db.flush()
    # BH-31: dense standby positions per shift (was always position=1).
    from .services import renumber_standby
    for shift in shifts:
        renumber_standby(db, shift.id)

    # Past attended -> fees (kuch paid, kuch owed), ratings, messages
    fee_count = 0
    for idx, match in enumerate(matches):
        if match.status == MatchStatus.attended:
            if db.scalar(select(Fee).where(Fee.match_id == match.id)) is None:
                db.add(Fee(match_id=match.id, shift_id=match.shift_id,
                           employer_id=match.employer_id, worker_id=match.worker_id,
                           amount_inr=settings.fee_per_filled_shift_inr,
                           status=FeeStatus.paid if idx % 2 == 0 else FeeStatus.owed))
                fee_count += 1
            if db.scalar(select(Rating).where(Rating.match_id == match.id,
                                              Rating.rater_id == match.employer_id)) is None:
                db.add(Rating(match_id=match.id, rater_id=match.employer_id,
                              ratee_id=match.worker_id, stars=4 + (idx % 2),
                              comment="Seed review: time par aaya, kaam achha tha."))
            if db.scalar(select(Rating).where(Rating.match_id == match.id,
                                              Rating.rater_id == match.worker_id)) is None:
                db.add(Rating(match_id=match.id, rater_id=match.worker_id,
                              ratee_id=match.employer_id, stars=5,
                              comment="Seed review: payment time par mila."))

    chat_matches = [m for m in matches if m.status in
                    (MatchStatus.matched, MatchStatus.confirmed, MatchStatus.attended)][:20]
    for match in chat_matches:
        for sender_id, body in [
            (match.employer_id, "Namaste! Shift ke liye confirm ho? (seed message)"),
            (match.worker_id, "Haan sir/madam, main time par pahunch jaunga/jaungi. (seed message)"),
        ]:
            if db.scalar(select(Message).where(Message.match_id == match.id,
                                               Message.sender_id == sender_id,
                                               Message.body == body)) is None:
                db.add(Message(match_id=match.id, sender_id=sender_id, body=body))

    # Kuch notifications + disputes taaki admin screens khaali na lagein
    for match in matches[:8]:
        exists = db.scalar(select(func.count(Notification.id)).where(
            Notification.user_id == match.employer_id,
            Notification.type == "new_candidate",
            Notification.data["match_id"].as_string() == match.id)) or 0
        if not exists:
            create_notification(db, match.employer_id, "new_candidate",
                                "Naya candidate mila",
                                f"Seed candidate '{match.shift.title}' ke liye.",
                                {"match_id": match.id, "shift_id": match.shift_id})
    for k, match in enumerate(matches[:2]):
        subject = f"Seed dispute {k + 1}: payment timing"
        if db.scalar(select(Dispute).where(Dispute.subject == subject)) is None:
            db.add(Dispute(reporter_id=match.worker_id, match_id=match.id,
                           shift_id=match.shift_id, subject=subject,
                           description="Seed dispute for admin demo."))

    db.commit()
    counts = {
        "admin_phone": admin.phone,
        "workers": db.scalar(select(func.count(User.id)).where(
            User.role == Role.worker, User.is_seed.is_(True))) or 0,
        "employers": db.scalar(select(func.count(User.id)).where(
            User.role == Role.employer, User.is_seed.is_(True))) or 0,
        "shifts": db.scalar(select(func.count(Shift.id)).where(
            Shift.seed_key.is_not(None))) or 0,
        "swipes": db.scalar(select(func.count(Swipe.id))) or 0,
        "matches": db.scalar(select(func.count(Match.id))) or 0,
        "messages": db.scalar(select(func.count(Message.id))) or 0,
        "ratings": db.scalar(select(func.count(Rating.id))) or 0,
        "fees": db.scalar(select(func.count(Fee.id))) or 0,
        "notifications": db.scalar(select(func.count(Notification.id))) or 0,
        "disputes": db.scalar(select(func.count(Dispute.id))) or 0,
    }
    return counts


def main() -> int:
    if settings.env == "prod":
        print("ERROR: seed refuses to run with ENV=prod", file=sys.stderr)
        return 1
    if settings.database_url.startswith("sqlite"):
        Base.metadata.create_all(bind=engine)  # dev convenience; prod me alembic
    db = SessionLocal()
    try:
        counts = seed(db)
    finally:
        db.close()
    print("Seed done (fictional data):", counts)
    print(f"Admin login phone: {counts['admin_phone']} (OTP dev mode me response me aayega)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
