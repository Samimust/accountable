"""Pydantic request/response schemas. Money is integer USD cents everywhere."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Stamped(ORMModel):
    """Response mixin exposing the who-added / who-last-changed stamps. These are
    output-only: they are set server-side from the verified token and are never
    accepted as request fields (see docs/specs/accounts.md)."""

    created_by: Optional[str] = None
    updated_by: Optional[str] = None


# --- Organizations ----------------------------------------------------------


class OrganizationCreate(BaseModel):
    name: str = Field(min_length=1)
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None


class OrganizationUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None


class Organization(Stamped):
    id: int
    name: str
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


# --- Contacts ---------------------------------------------------------------


class ContactCreate(BaseModel):
    name: str = Field(min_length=1)
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    organization_id: int
    status: ContactStatus


class ContactUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    organization_id: Optional[int] = None
    status: Optional[ContactStatus] = None


class Contact(Stamped):
    id: int
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    organization_id: int
    status: ContactStatus
    created_at: datetime
    updated_at: datetime


# --- Deals ------------------------------------------------------------------


class DealCreate(BaseModel):
    name: str = Field(min_length=1)
    organization_id: int
    primary_contact_id: int
    stage: Stage = "New"
    value: int = Field(default=0, ge=0)  # USD cents
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    probability_is_manual: bool = False
    close_date: Optional[date] = None


class DealUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    organization_id: Optional[int] = None
    primary_contact_id: Optional[int] = None
    stage: Optional[Stage] = None
    value: Optional[int] = Field(default=None, ge=0)
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    probability_is_manual: Optional[bool] = None
    close_date: Optional[date] = None
    board_position: Optional[float] = None


class Deal(Stamped):
    id: int
    name: str
    organization_id: int
    primary_contact_id: int
    stage: Stage
    value: int
    probability: int
    probability_is_manual: bool
    close_date: Optional[date] = None
    board_position: float
    created_at: datetime
    updated_at: datetime
    # Derived, filled by the route layer.
    is_late: bool = False


# --- Activities -------------------------------------------------------------


class ActivityCreate(BaseModel):
    type: ActivityType
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    description: str = ""
    happened_at: Optional[datetime] = None
    follow_up_date: Optional[date] = None
    follow_up_done: bool = False


class ActivityUpdate(BaseModel):
    type: Optional[ActivityType] = None
    description: Optional[str] = None
    happened_at: Optional[datetime] = None
    follow_up_date: Optional[date] = None
    follow_up_done: Optional[bool] = None


class Activity(Stamped):
    id: int
    type: str  # includes "stage_change" for automatic entries
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    description: str
    happened_at: datetime
    follow_up_date: Optional[date] = None
    follow_up_done: bool
    created_at: datetime
    updated_at: datetime


# --- Search -----------------------------------------------------------------

SearchKind = Literal["organization", "contact", "deal"]


class SearchResult(BaseModel):
    """One hit from the top-bar search, carrying just enough to link to the
    record's detail page (accounts.md)."""

    id: int
    kind: SearchKind
    name: str


class SearchResults(BaseModel):
    """Top-bar search results, grouped by kind."""

    organizations: list[SearchResult] = Field(default_factory=list)
    contacts: list[SearchResult] = Field(default_factory=list)
    deals: list[SearchResult] = Field(default_factory=list)
