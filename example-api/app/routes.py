from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

router = APIRouter(prefix="/api/test/v1/user", tags=["Users"])


class User(BaseModel):
    id: int
    name: str
    year: int
    email: str


# In-memory data, for demonstration only.
users: list[User] = [
    User(id=1, name="Test User 1", year=2025, email="user1@example.com"),
    User(id=2, name="Test User 2", year=2026, email="user2@example.com"),
    User(id=3, name="Test User 3", year=2027, email="user3@example.com"),
]


@router.get("/list")
def list_users() -> list[User]:
    return users


@router.get("/get_id/{id}")
def get_user(id: int) -> User:
    for user in users:
        if user.id == id:
            return user
    raise HTTPException(status.HTTP_404_NOT_FOUND, f"User {id} not found")


@router.post("/create_user", status_code=status.HTTP_201_CREATED)
def create_user(user: User) -> User:
    if any(u.id == user.id for u in users):
        raise HTTPException(status.HTTP_409_CONFLICT, f"A user with id {user.id} already exists")
    users.append(user)
    return user
