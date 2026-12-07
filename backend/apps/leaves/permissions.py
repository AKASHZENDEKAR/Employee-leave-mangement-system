from rest_framework.permissions import BasePermission


class IsManager(BasePermission):
    message = "Manager access is required."

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and request.user.role == request.user.Role.MANAGER
        )


class IsEmployee(BasePermission):
    message = "Employee access is required."

    def has_permission(self, request, view):
        return (
            request.user.is_authenticated
            and request.user.role == request.user.Role.EMPLOYEE
        )
