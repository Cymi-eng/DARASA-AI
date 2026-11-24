
from django.contrib.auth import get_user_model
from django.urls import reverse

from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    ClassRoom,
    FeePayment,
    School,
    Student,
    Teacher,
    UserProfile,
)


User = get_user_model()


class DarasaAPITestCase(APITestCase):

    def setUp(self):
        self.school_a = School.objects.create(
            name="Darasa Academy",
            location="Nairobi",
            phone="0700000001",
        )

        self.school_b = School.objects.create(
            name="Future Scholars",
            location="Mombasa",
            phone="0700000002",
        )

        self.admin = self.create_user(
            "admin_a",
            "ADMIN",
            self.school_a,
        )

        self.teacher = self.create_user(
            "teacher_a",
            "TEACHER",
            self.school_a,
        )

        self.bursar = self.create_user(
            "bursar_a",
            "BURSAR",
            self.school_a,
        )

        self.other_school_admin = self.create_user(
            "admin_b",
            "ADMIN",
            self.school_b,
        )

        self.student_a = Student.objects.create(
            first_name="John",
            last_name="Kamau",
            admission_number="DARASA001",
            grade="G1",
            school=self.school_a,
        )

        self.student_b = Student.objects.create(
            first_name="Mary",
            last_name="Achieng",
            admission_number="DARASA002",
            grade="G1",
            school=self.school_b,
        )

        self.classroom_a = ClassRoom.objects.create(
            school=self.school_a,
            name="Grade 1 Blue",
            grade="G1",
        )

        self.classroom_b = ClassRoom.objects.create(
            school=self.school_b,
            name="Grade 1 Red",
            grade="G1",
        )

        self.classroom_a_two = ClassRoom.objects.create(
            school=self.school_a,
            name="Grade 1 Green",
            grade="G1",
        )

        self.teacher_record = Teacher.objects.create(
            user=self.teacher,
            school=self.school_a,
            phone="0711111111",
        )

        self.teacher_record.classrooms.add(
            self.classroom_a,
        )

        self.student_a.classroom = self.classroom_a
        self.student_a.save()

        self.payment_a = FeePayment.objects.create(
            student=self.student_a,
            amount="5000.00",
            status="CONFIRMED",
        )

    def create_user(self, username, role, school):
        user = User.objects.create_user(
            username=username,
            password="StrongPassword123!",
        )

        UserProfile.objects.create(
            user=user,
            school=school,
            role=role,
        )

        return user

    def authenticate(self, user):
        refresh = RefreshToken.for_user(user)

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {refresh.access_token}"
        )

    def get_results(self, response):
        """
        Supports both paginated and unpaginated DRF responses.
        """
        data = response.data

        if isinstance(data, list):
            return data

        if isinstance(data, dict):
            return data.get("results", data)

        return data

    def create_pending_student(
        self,
        admission_number,
        classroom=None,
        first_name="Pending",
        last_name="Student",
    ):
        return Student.objects.create(
            first_name=first_name,
            last_name=last_name,
            admission_number=admission_number,
            grade="G1",
            school=self.school_a,
            classroom=None,
            requested_classroom=classroom,
            approval_status="PENDING",
        )


class SchoolIsolationTests(DarasaAPITestCase):

    def test_user_only_sees_students_from_own_school(self):
        self.authenticate(self.admin)

        response = self.client.get(
            reverse("student-list")
        )

        self.assertEqual(response.status_code, 200)

        students = self.get_results(response)

        student_ids = [
            student["id"]
            for student in students
        ]

        self.assertIn(self.student_a.id, student_ids)
        self.assertNotIn(self.student_b.id, student_ids)

    def test_user_cannot_access_student_from_another_school(self):
        self.authenticate(self.admin)

        response = self.client.get(
            reverse(
                "student-detail",
                args=[self.student_b.id],
            )
        )

        self.assertEqual(response.status_code, 404)

    def test_user_cannot_create_student_for_another_school(self):
        self.authenticate(self.admin)

        response = self.client.post(
            reverse("student-list"),
            {
                "first_name": "Peter",
                "last_name": "Otieno",
                "admission_number": "DARASA003",
                "grade": "G1",
                "school": self.school_b.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("school", response.data)

        self.assertEqual(
            Student.objects.filter(
                admission_number="DARASA003"
            ).count(),
            0,
        )


class RoleAccessTests(DarasaAPITestCase):

    def test_admin_can_access_students(self):
        self.authenticate(self.admin)

        response = self.client.get(
            reverse("student-list")
        )

        self.assertEqual(response.status_code, 200)

    def test_teacher_can_access_students(self):
        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("student-list")
        )

        self.assertEqual(response.status_code, 200)

    def test_bursar_can_access_fee_payments(self):
        self.authenticate(self.bursar)

        response = self.client.get(
            reverse("feepayment-list")
        )

        self.assertEqual(response.status_code, 200)

    def test_teacher_cannot_access_fee_payments(self):
        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("feepayment-list")
        )

        self.assertEqual(response.status_code, 403)

    def test_bursar_cannot_access_competencies(self):
        self.authenticate(self.bursar)

        response = self.client.get(
            reverse("competency-list")
        )

        self.assertEqual(response.status_code, 403)

    def test_teacher_cannot_manage_teachers(self):
        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("teacher-list")
        )

        self.assertEqual(response.status_code, 403)

    def test_bursar_cannot_manage_teachers(self):
        self.authenticate(self.bursar)

        response = self.client.get(
            reverse("teacher-list")
        )

        self.assertEqual(response.status_code, 403)

    def test_admin_can_access_teachers(self):
        self.authenticate(self.admin)

        response = self.client.get(
            reverse("teacher-list")
        )

        self.assertEqual(response.status_code, 200)


class TeacherSecurityTests(DarasaAPITestCase):

    def test_teacher_only_sees_assigned_classrooms(self):
        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("classroom-list")
        )

        self.assertEqual(response.status_code, 200)

        classrooms = self.get_results(response)

        classroom_ids = [
            classroom["id"]
            for classroom in classrooms
        ]

        self.assertIn(self.classroom_a.id, classroom_ids)
        self.assertNotIn(self.classroom_a_two.id, classroom_ids)
        self.assertNotIn(self.classroom_b.id, classroom_ids)

    def test_teacher_only_sees_students_in_assigned_classrooms(self):
        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("student-list")
        )

        self.assertEqual(response.status_code, 200)

        students = self.get_results(response)

        student_ids = [
            student["id"]
            for student in students
        ]

        self.assertIn(self.student_a.id, student_ids)
        self.assertNotIn(self.student_b.id, student_ids)

    def test_teacher_can_see_pending_request_for_assigned_classroom(self):
        pending_student = self.create_pending_student(
            "DARASA004",
            classroom=self.classroom_a,
            first_name="Alice",
            last_name="Wanjiku",
        )

        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("student-pending-approvals")
        )

        self.assertEqual(response.status_code, 200)

        students = self.get_results(response)

        student_ids = [
            student["id"]
            for student in students
        ]

        self.assertIn(pending_student.id, student_ids)

    def test_teacher_cannot_see_pending_request_for_another_classroom(self):
        other_teacher = self.create_user(
            "teacher_b",
            "TEACHER",
            self.school_a,
        )

        other_teacher_record = Teacher.objects.create(
            user=other_teacher,
            school=self.school_a,
        )

        other_teacher_record.classrooms.add(
            self.classroom_a_two
        )

        pending_student = self.create_pending_student(
            "DARASA009",
            classroom=self.classroom_a_two,
        )

        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("student-pending-approvals")
        )

        self.assertEqual(response.status_code, 200)

        students = self.get_results(response)

        student_ids = [
            student["id"]
            for student in students
        ]

        self.assertNotIn(pending_student.id, student_ids)

    def test_teacher_cannot_see_student_with_no_classroom_request(self):
        unassigned_student = self.create_pending_student(
            "DARASA010",
            classroom=None,
        )

        self.authenticate(self.teacher)

        response = self.client.get(
            reverse("student-list")
        )

        self.assertEqual(response.status_code, 200)

        students = self.get_results(response)

        student_ids = [
            student["id"]
            for student in students
        ]

        self.assertNotIn(unassigned_student.id, student_ids)

    def test_teacher_can_approve_registration_for_assigned_classroom(self):
        pending_student = self.create_pending_student(
            "DARASA005",
            classroom=self.classroom_a,
            first_name="Kevin",
            last_name="Mwangi",
        )

        self.authenticate(self.teacher)

        response = self.client.post(
            reverse(
                "student-approve",
                args=[pending_student.id],
            ),
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
            response.data,
        )

        pending_student.refresh_from_db()

        self.assertEqual(
            pending_student.classroom_id,
            self.classroom_a.id,
        )

        self.assertEqual(
            pending_student.approval_status,
            "APPROVED",
        )

        self.assertEqual(
            pending_student.reviewed_by_id,
            self.teacher.id,
        )

        self.assertIsNotNone(
            pending_student.reviewed_at
        )

    def test_teacher_can_reject_registration_for_assigned_classroom(self):
        pending_student = self.create_pending_student(
            "DARASA011",
            classroom=self.classroom_a,
        )

        self.authenticate(self.teacher)

        response = self.client.post(
            reverse(
                "student-reject",
                args=[pending_student.id],
            ),
            {
                "reason": "Please verify your admission details."
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
            response.data,
        )

        pending_student.refresh_from_db()

        self.assertEqual(
            pending_student.approval_status,
            "REJECTED",
        )

        self.assertIsNone(
            pending_student.classroom_id
        )

        self.assertEqual(
            pending_student.rejection_reason,
            "Please verify your admission details.",
        )

    def test_teacher_cannot_approve_another_teachers_registration(self):
        other_teacher = self.create_user(
            "teacher_c",
            "TEACHER",
            self.school_a,
        )

        other_teacher_record = Teacher.objects.create(
            user=other_teacher,
            school=self.school_a,
        )

        other_teacher_record.classrooms.add(
            self.classroom_a_two
        )

        pending_student = self.create_pending_student(
            "DARASA012",
            classroom=self.classroom_a_two,
        )

        self.authenticate(self.teacher)

        response = self.client.post(
            reverse(
                "student-approve",
                args=[pending_student.id],
            ),
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 404)

        pending_student.refresh_from_db()

        self.assertEqual(
            pending_student.approval_status,
            "PENDING",
        )

        self.assertIsNone(
            pending_student.classroom_id
        )

    def test_teacher_cannot_approve_request_without_requested_classroom(self):
        pending_student = self.create_pending_student(
            "DARASA013",
            classroom=None,
        )

        self.authenticate(self.teacher)

        response = self.client.post(
            reverse(
                "student-approve",
                args=[pending_student.id],
            ),
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 404)

        pending_student.refresh_from_db()

        self.assertEqual(
            pending_student.approval_status,
            "PENDING",
        )

        self.assertIsNone(
            pending_student.classroom_id
        )

    def test_teacher_cannot_assign_student_through_ordinary_update(self):
        pending_student = self.create_pending_student(
            "DARASA006",
            classroom=self.classroom_a,
        )

        self.authenticate(self.teacher)

        response = self.client.patch(
            reverse(
                "student-detail",
                args=[pending_student.id],
            ),
            {
                "classroom": self.classroom_a.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)

        pending_student.refresh_from_db()

        self.assertIsNone(
            pending_student.classroom_id
        )

        self.assertEqual(
            pending_student.approval_status,
            "PENDING",
        )

    def test_teacher_cannot_assign_student_to_unassigned_classroom(self):
        pending_student = self.create_pending_student(
            "DARASA014",
            classroom=self.classroom_a,
        )

        self.authenticate(self.teacher)

        response = self.client.patch(
            reverse(
                "student-detail",
                args=[pending_student.id],
            ),
            {
                "classroom": self.classroom_a_two.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)

        pending_student.refresh_from_db()

        self.assertIsNone(
            pending_student.classroom_id
        )

        self.assertEqual(
            pending_student.approval_status,
            "PENDING",
        )

    def test_teacher_cannot_create_student_records(self):
        self.authenticate(self.teacher)

        response = self.client.post(
            reverse("student-list"),
            {
                "first_name": "Peter",
                "last_name": "Kamau",
                "admission_number": "DARASA007",
                "grade": "G1",
                "classroom": self.classroom_a.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)

        self.assertFalse(
            Student.objects.filter(
                admission_number="DARASA007"
            ).exists()
        )

    def test_teacher_cannot_create_classroom(self):
        self.authenticate(self.teacher)

        response = self.client.post(
            reverse("classroom-list"),
            {
                "name": "Unauthorized Class",
                "grade": "G2",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)

        self.assertFalse(
            ClassRoom.objects.filter(
                name="Unauthorized Class"
            ).exists()
        )

    def test_teacher_cannot_access_unassigned_classroom(self):
        self.authenticate(self.teacher)

        response = self.client.get(
            reverse(
                "classroom-detail",
                args=[self.classroom_a_two.id],
            )
        )

        self.assertEqual(response.status_code, 404)

    def test_teacher_cannot_access_student_in_unassigned_classroom(self):
        student = Student.objects.create(
            first_name="Alice",
            last_name="Wanjiku",
            admission_number="DARASA008",
            grade="G1",
            school=self.school_a,
            classroom=self.classroom_a_two,
        )

        self.authenticate(self.teacher)

        response = self.client.get(
            reverse(
                "student-detail",
                args=[student.id],
            )
        )

        self.assertEqual(response.status_code, 404)


class CrossSchoolSecurityTests(DarasaAPITestCase):

    def test_school_b_admin_cannot_see_school_a_students(self):
        self.authenticate(self.other_school_admin)

        response = self.client.get(
            reverse("student-list")
        )

        self.assertEqual(response.status_code, 200)

        students = self.get_results(response)

        student_ids = [
            student["id"]
            for student in students
        ]

        self.assertNotIn(self.student_a.id, student_ids)

    def test_school_b_admin_cannot_access_school_a_classroom(self):
        self.authenticate(self.other_school_admin)

        response = self.client.get(
            reverse(
                "classroom-detail",
                args=[self.classroom_a.id],
            )
        )

        self.assertEqual(response.status_code, 404)

    def test_school_b_admin_cannot_access_school_a_payment(self):
        self.authenticate(self.other_school_admin)

        response = self.client.get(
            reverse(
                "feepayment-detail",
                args=[self.payment_a.id],
            )
        )

        self.assertEqual(response.status_code, 404)


class AuthenticationTests(DarasaAPITestCase):

    def test_unauthenticated_user_cannot_access_students(self):
        response = self.client.get(
            reverse("student-list")
        )

        self.assertEqual(response.status_code, 401)

    def test_unauthenticated_user_cannot_access_dashboard(self):
        response = self.client.get(
            reverse("dashboard")
        )

        self.assertEqual(response.status_code, 401)
