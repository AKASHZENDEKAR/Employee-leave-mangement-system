from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import User


class AccountsAPITests(APITestCase):
    def setUp(self):
        self.register_url = reverse("register")
        self.login_url = reverse("login")
        self.refresh_url = reverse("token-refresh")
        self.logout_url = reverse("logout")
        self.me_url = reverse("me")

        self.user = User.objects.create_user(
            username="alice",
            email="alice@example.com",
            first_name="Alice",
            last_name="Smith",
            password="StrongPassword123!",
            role=User.Role.EMPLOYEE,
        )

    def test_register_creates_employee_and_forces_role(self):
        response = self.client.post(
            self.register_url,
            {
                "first_name": " Bob ",
                "last_name": " Jones ",
                "username": " bob ",
                "email": "BOB@EXAMPLE.COM",
                "password": "StrongPassword123!",
                "password_confirm": "StrongPassword123!",
                "role": User.Role.MANAGER,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="bob")
        self.assertEqual(user.role, User.Role.EMPLOYEE)
        self.assertEqual(user.email, "bob@example.com")
        self.assertEqual(user.first_name, "Bob")
        self.assertEqual(user.last_name, "Jones")

    def test_register_rejects_duplicate_email_and_username_case_insensitive(self):
        response = self.client.post(
            self.register_url,
            {
                "username": "ALICE",
                "email": "ALICE@EXAMPLE.COM",
                "password": "StrongPassword123!",
                "password_confirm": "StrongPassword123!",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("username", response.data)
        self.assertIn("email", response.data)

    def test_register_rejects_weak_and_mismatched_passwords(self):
        mismatch = self.client.post(
            self.register_url,
            {
                "username": "charlie",
                "email": "charlie@example.com",
                "password": "StrongPassword123!",
                "password_confirm": "DifferentPassword123!",
            },
            format="json",
        )
        self.assertEqual(mismatch.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password_confirm", mismatch.data)

        numeric_only = self.client.post(
            self.register_url,
            {
                "username": "charlie",
                "email": "charlie@example.com",
                "password": "12345678",
                "password_confirm": "12345678",
            },
            format="json",
        )
        self.assertEqual(numeric_only.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("password", numeric_only.data)

    def test_login_me_refresh_and_logout_blacklist(self):
        login_response = self.client.post(
            self.login_url,
            {"username": "alice", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
        access = login_response.data["access"]
        refresh = login_response.data["refresh"]

        # Unauthenticated /me fails
        self.assertEqual(self.client.get(self.me_url).status_code, status.HTTP_401_UNAUTHORIZED)

        # Authenticated /me returns current user
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me_response = self.client.get(self.me_url)
        self.assertEqual(me_response.status_code, status.HTTP_200_OK)
        self.assertEqual(me_response.data["username"], "alice")
        self.assertEqual(me_response.data["role"], User.Role.EMPLOYEE)

        # Refresh rotates token
        refresh_response = self.client.post(
            self.refresh_url,
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(refresh_response.status_code, status.HTTP_200_OK)
        new_refresh = refresh_response.data["refresh"]

        # Logout blacklists the new refresh token
        logout_response = self.client.post(
            self.logout_url,
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(logout_response.status_code, status.HTTP_200_OK)

        # Refreshing with blacklisted token fails
        after_logout = self.client.post(
            self.refresh_url,
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(after_logout.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_supports_case_insensitive_and_trimmed_username(self):
        response = self.client.post(
            self.login_url,
            {"username": "  ALICE  ", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
