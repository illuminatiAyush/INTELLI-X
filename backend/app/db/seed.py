from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.models import (
    ActivityLog,
    AttendanceRecord,
    AttendanceSession,
    Batch,
    BatchStudent,
    Institute,
    InviteCode,
    LectureSession,
    Notice,
    Notification,
    Profile,
    Resource,
    Student,
    Teacher,
)

INSTITUTE_ID = "11111111-1111-1111-1111-111111111111"
ADMIN_PROFILE_ID = "22222222-2222-2222-2222-222222222201"
TEACHER1_PROFILE_ID = "22222222-2222-2222-2222-222222222202"
TEACHER2_PROFILE_ID = "22222222-2222-2222-2222-222222222203"
STUDENT1_PROFILE_ID = "22222222-2222-2222-2222-222222222211"
STUDENT2_PROFILE_ID = "22222222-2222-2222-2222-222222222212"
STUDENT3_PROFILE_ID = "22222222-2222-2222-2222-222222222213"
STUDENT4_PROFILE_ID = "22222222-2222-2222-2222-222222222214"
STUDENT5_PROFILE_ID = "22222222-2222-2222-2222-222222222215"


def seed_eskolaria_academy(db: Session) -> None:
    """Populate realistic Eskolaria Academy seed records if database is empty."""
    if db.query(Institute).first():
        return

    settings = get_settings()
    default_pw_hash = hash_password("eskolaria123")
    inst = Institute(
        id=INSTITUTE_ID,
        name=settings.institute_name,
        owner_name="Dr. Arvind Kulkarni",
        email="director@eskolaria.edu",
        phone="+91 98200 11223",
        join_code="ESK001",
    )
    db.add(inst)
    db.flush()

    profiles = [
        Profile(
            id=ADMIN_PROFILE_ID,
            email="admin@eskolaria.edu",
            full_name="Arvind Kulkarni",
            phone="+91 98200 11223",
            role="admin",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
        Profile(
            id=TEACHER1_PROFILE_ID,
            email="verma@eskolaria.edu",
            full_name="Prof. Rajesh Verma",
            phone="+91 98201 22334",
            role="teacher",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
        Profile(
            id=TEACHER2_PROFILE_ID,
            email="ray@eskolaria.edu",
            full_name="Dr. Ananya Ray",
            phone="+91 98202 33445",
            role="teacher",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
        Profile(
            id=STUDENT1_PROFILE_ID,
            email="aarav@eskolaria.edu",
            full_name="Aarav Mehta",
            phone="+91 98201 44520",
            role="student",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
        Profile(
            id=STUDENT2_PROFILE_ID,
            email="riya@eskolaria.edu",
            full_name="Riya Sen",
            phone="+91 97112 88909",
            role="student",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
        Profile(
            id=STUDENT3_PROFILE_ID,
            email="kabir@eskolaria.edu",
            full_name="Kabir Joshi",
            phone="+91 98334 11199",
            role="student",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
        Profile(
            id=STUDENT4_PROFILE_ID,
            email="ananya@eskolaria.edu",
            full_name="Ananya Nair",
            phone="+91 98111 77654",
            role="student",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
        Profile(
            id=STUDENT5_PROFILE_ID,
            email="rohan@eskolaria.edu",
            full_name="Rohan Deshmukh",
            phone="+91 98450 22311",
            role="student",
            institute_id=INSTITUTE_ID,
            password_hash=default_pw_hash,
            is_activated=True,
        ),
    ]
    db.add_all(profiles)
    db.flush()

    t1 = Teacher(
        id="33333333-3333-3333-3333-333333333301",
        profile_id=TEACHER1_PROFILE_ID,
        institute_id=INSTITUTE_ID,
        name="Prof. Rajesh Verma",
        email="verma@eskolaria.edu",
        phone="+91 98201 22334",
        specialization="Physics & Mechanics",
    )
    t2 = Teacher(
        id="33333333-3333-3333-3333-333333333302",
        profile_id=TEACHER2_PROFILE_ID,
        institute_id=INSTITUTE_ID,
        name="Dr. Ananya Ray",
        email="ray@eskolaria.edu",
        phone="+91 98202 33445",
        specialization="Organic Chemistry",
    )
    db.add_all([t1, t2])

    s1 = Student(
        id="44444444-4444-4444-4444-444444444401",
        profile_id=STUDENT1_PROFILE_ID,
        institute_id=INSTITUTE_ID,
        name="Aarav Mehta",
        email="aarav@eskolaria.edu",
        phone="+91 98201 44520",
        parent_name="Sanjay Mehta",
        parent_phone="+91 98201 44521",
        parent_email="sanjay.mehta@mail.com",
        enrollment_no="ESK-2026-001",
    )
    s2 = Student(
        id="44444444-4444-4444-4444-444444444402",
        profile_id=STUDENT2_PROFILE_ID,
        institute_id=INSTITUTE_ID,
        name="Riya Sen",
        email="riya@eskolaria.edu",
        phone="+91 97112 88909",
        parent_name="Sunita Sen",
        parent_phone="+91 97112 88910",
        parent_email="sunita.sen@mail.com",
        enrollment_no="ESK-2026-002",
    )
    s3 = Student(
        id="44444444-4444-4444-4444-444444444403",
        profile_id=STUDENT3_PROFILE_ID,
        institute_id=INSTITUTE_ID,
        name="Kabir Joshi",
        email="kabir@eskolaria.edu",
        phone="+91 98334 11199",
        parent_name="Manoj Joshi",
        parent_phone="+91 98334 11200",
        parent_email="manoj.joshi@mail.com",
        enrollment_no="ESK-2026-003",
    )
    s4 = Student(
        id="44444444-4444-4444-4444-444444444404",
        profile_id=STUDENT4_PROFILE_ID,
        institute_id=INSTITUTE_ID,
        name="Ananya Nair",
        email="ananya@eskolaria.edu",
        phone="+91 98111 77654",
        parent_name="Vikram Nair",
        parent_phone="+91 98111 77655",
        parent_email="vikram.nair@mail.com",
        enrollment_no="ESK-2026-004",
    )
    s5 = Student(
        id="44444444-4444-4444-4444-444444444405",
        profile_id=STUDENT5_PROFILE_ID,
        institute_id=INSTITUTE_ID,
        name="Rohan Deshmukh",
        email="rohan@eskolaria.edu",
        phone="+91 98450 22311",
        parent_name="Priya Deshmukh",
        parent_phone="+91 98450 22312",
        parent_email="priya.d@mail.com",
        enrollment_no="ESK-2026-005",
    )
    db.add_all([s1, s2, s3, s4, s5])
    db.flush()

    b1 = Batch(
        id="55555555-5555-5555-5555-555555555501",
        institute_id=INSTITUTE_ID,
        name="Alpha JEE 2026",
        subject="Physics",
        teacher_id=t1.id,
        teacher_profile_id=TEACHER1_PROFILE_ID,
        join_code="ALPHAJEE26",
        is_archived=False,
    )
    b2 = Batch(
        id="55555555-5555-5555-5555-555555555502",
        institute_id=INSTITUTE_ID,
        name="NEET Morning 2026",
        subject="Chemistry",
        teacher_id=t2.id,
        teacher_profile_id=TEACHER2_PROFILE_ID,
        join_code="NEETMORN26",
        is_archived=False,
    )
    db.add_all([b1, b2])
    db.flush()

    enrollments = [
        BatchStudent(
            batch_id=b1.id,
            student_id=s1.id,
            student_profile_id=STUDENT1_PROFILE_ID,
            institute_id=INSTITUTE_ID,
        ),
        BatchStudent(
            batch_id=b1.id,
            student_id=s4.id,
            student_profile_id=STUDENT4_PROFILE_ID,
            institute_id=INSTITUTE_ID,
        ),
        BatchStudent(
            batch_id=b1.id,
            student_id=s5.id,
            student_profile_id=STUDENT5_PROFILE_ID,
            institute_id=INSTITUTE_ID,
        ),
        BatchStudent(
            batch_id=b2.id,
            student_id=s2.id,
            student_profile_id=STUDENT2_PROFILE_ID,
            institute_id=INSTITUTE_ID,
        ),
        BatchStudent(
            batch_id=b2.id,
            student_id=s3.id,
            student_profile_id=STUDENT3_PROFILE_ID,
            institute_id=INSTITUTE_ID,
        ),
    ]
    db.add_all(enrollments)

    today = date.today()
    yesterday = today - timedelta(days=1)

    l1 = LectureSession(
        id="66666666-6666-6666-6666-666666666601",
        institute_id=INSTITUTE_ID,
        batch_id=b1.id,
        teacher_profile_id=TEACHER1_PROFILE_ID,
        title="Wave Optics & Interference",
        subject="Physics",
        room="Hall A",
        scheduled_date=today,
        start_time="09:00 AM",
        end_time="10:30 AM",
        status="finished",
        created_by=ADMIN_PROFILE_ID,
    )
    l2 = LectureSession(
        id="66666666-6666-6666-6666-666666666602",
        institute_id=INSTITUTE_ID,
        batch_id=b2.id,
        teacher_profile_id=TEACHER2_PROFILE_ID,
        title="Reaction Mechanisms & Stereochemistry",
        subject="Chemistry",
        room="Room 204",
        scheduled_date=today,
        start_time="11:00 AM",
        end_time="12:30 PM",
        status="in_progress",
        created_by=ADMIN_PROFILE_ID,
    )
    l3 = LectureSession(
        id="66666666-6666-6666-6666-666666666603",
        institute_id=INSTITUTE_ID,
        batch_id=b1.id,
        teacher_profile_id=TEACHER1_PROFILE_ID,
        title="Electrostatics & Gauss Law",
        subject="Physics",
        room="Hall A",
        scheduled_date=yesterday,
        start_time="09:00 AM",
        end_time="10:30 AM",
        status="finished",
        created_by=ADMIN_PROFILE_ID,
    )
    db.add_all([l1, l2, l3])
    db.flush()

    # Attendance for l1 and l3 so Aarav Mehta falls below 75% (0/2 = 0% or 1/2 = 50%)
    sess1 = AttendanceSession(
        id="77777777-7777-7777-7777-777777777701",
        institute_id=INSTITUTE_ID,
        lecture_id=l1.id,
        batch_id=b1.id,
        marked_by=TEACHER1_PROFILE_ID,
    )
    sess3 = AttendanceSession(
        id="77777777-7777-7777-7777-777777777703",
        institute_id=INSTITUTE_ID,
        lecture_id=l3.id,
        batch_id=b1.id,
        marked_by=TEACHER1_PROFILE_ID,
    )
    db.add_all([sess1, sess3])
    db.flush()

    db.add_all([
        AttendanceRecord(
            institute_id=INSTITUTE_ID,
            session_id=sess1.id,
            lecture_id=l1.id,
            batch_id=b1.id,
            student_id=s1.id,
            status="absent",
            marked_by=TEACHER1_PROFILE_ID,
        ),
        AttendanceRecord(
            institute_id=INSTITUTE_ID,
            session_id=sess1.id,
            lecture_id=l1.id,
            batch_id=b1.id,
            student_id=s4.id,
            status="present",
            marked_by=TEACHER1_PROFILE_ID,
        ),
        AttendanceRecord(
            institute_id=INSTITUTE_ID,
            session_id=sess1.id,
            lecture_id=l1.id,
            batch_id=b1.id,
            student_id=s5.id,
            status="late",
            marked_by=TEACHER1_PROFILE_ID,
        ),
        AttendanceRecord(
            institute_id=INSTITUTE_ID,
            session_id=sess3.id,
            lecture_id=l3.id,
            batch_id=b1.id,
            student_id=s1.id,
            status="absent",
            marked_by=TEACHER1_PROFILE_ID,
        ),
        AttendanceRecord(
            institute_id=INSTITUTE_ID,
            session_id=sess3.id,
            lecture_id=l3.id,
            batch_id=b1.id,
            student_id=s4.id,
            status="present",
            marked_by=TEACHER1_PROFILE_ID,
        ),
        AttendanceRecord(
            institute_id=INSTITUTE_ID,
            session_id=sess3.id,
            lecture_id=l3.id,
            batch_id=b1.id,
            student_id=s5.id,
            status="present",
            marked_by=TEACHER1_PROFILE_ID,
        ),
    ])

    db.add_all([
        Notice(
            institute_id=INSTITUTE_ID,
            batch_id=None,
            title="Mid-Term Examination Datesheet & Guidelines",
            content="Mid-term assessment week begins next Monday across Eskolaria Academy.",
            is_urgent=True,
            is_pinned=True,
            author_id=ADMIN_PROFILE_ID,
            author_name="Arvind Kulkarni",
        ),
        Notice(
            institute_id=INSTITUTE_ID,
            batch_id=b1.id,
            title="Weekend Doubt Clearing Session: Wave Optics",
            content="Prof. Verma will hold a doubt session Saturday 2:00 PM in Hall A.",
            is_urgent=False,
            is_pinned=False,
            author_id=TEACHER1_PROFILE_ID,
            author_name="Prof. Rajesh Verma",
        ),
    ])

    db.add(
        Resource(
            institute_id=INSTITUTE_ID,
            batch_id=b1.id,
            title="Wave Optics Comprehensive Formula Sheet",
            description="Complete derivations for Young's Double Slit & Diffraction.",
            file_name="wave_optics_formulas.pdf",
            file_url="/api/v1/resources/demo/wave_optics_formulas.pdf",
            file_type="application/pdf",
            file_size_bytes=245760,
            uploaded_by=TEACHER1_PROFILE_ID,
            uploader_name="Prof. Rajesh Verma",
        )
    )

    db.add(
        InviteCode(
            code="7X92KL",
            email="newstudent@eskolaria.edu",
            role="student",
            full_name="Devansh Rao",
            institute_id=INSTITUTE_ID,
            batch_id=b1.id,
            parent_name="Meera Rao",
            parent_phone="+91 98222 10020",
        )
    )

    db.add(
        ActivityLog(
            institute_id=INSTITUTE_ID,
            actor_id=TEACHER1_PROFILE_ID,
            actor_name="Prof. Rajesh Verma",
            actor_role="teacher",
            action_type="attendance_marked",
            entity_type="lecture",
            entity_id=l1.id,
            description="Marked attendance for Wave Optics & Interference (Alpha JEE 2026).",
        )
    )

    db.add(
        Notification(
            institute_id=INSTITUTE_ID,
            user_id=ADMIN_PROFILE_ID,
            event_type="attendance_alert",
            title="Low Attendance Flagged",
            message="Aarav Mehta dropped below 75% attendance in Alpha JEE 2026.",
            link_path="/dashboard/attendance",
        )
    )

    db.commit()
