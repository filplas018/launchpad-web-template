import pytest
from pydantic import ValidationError

from app.modules.forms.schemas import ContactForm

VALID = {
    "name": "Jan Novák",
    "email": "jan@example.cz",
    "message": "Dobrý den, mám dotaz.",
}


def test_valid_form_defaults_to_no_location_empty_phone_and_honeypot() -> None:
    form = ContactForm.model_validate(VALID)

    assert form.location_id is None
    assert form.phone == ""
    assert form.website == ""
    assert form.is_spam is False


@pytest.mark.parametrize(
    ("value", "expected"),
    [(1, 1), (42, 42), ("7", 7), (2_147_483_647, 2_147_483_647), (None, None)],
)
def test_location_id_is_accepted(value: object, expected: int | None) -> None:
    assert ContactForm.model_validate({**VALID, "location_id": value}).location_id == expected


def test_surrounding_whitespace_is_stripped() -> None:
    form = ContactForm.model_validate(
        {**VALID, "name": "  Jan  ", "phone": " +420 777 123 456 ", "message": "\n Zpráva \n"}
    )

    assert form.name == "Jan"
    assert form.phone == "+420 777 123 456"
    assert form.message == "Zpráva"


def test_recipient_cannot_be_set_by_submitter() -> None:
    form = ContactForm.model_validate(
        {**VALID, "to": "cizi@example.cz", "recipient": "x@y.cz", "location_email": "x@y.cz"}
    )

    dumped = form.model_dump_json()
    assert "cizi@example.cz" not in dumped
    assert "x@y.cz" not in dumped


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("location_id", 0),
        ("location_id", -1),
        ("location_id", "abc"),
        ("location_id", ""),
        ("location_id", 1.5),
        ("location_id", "cizi@example.cz"),
        ("location_id", 2_147_483_648),
        ("name", ""),
        ("name", "   "),
        ("name", "x" * 121),
        ("email", "neni-email"),
        ("email", ""),
        ("phone", "1" * 41),
        ("phone", None),
        ("message", ""),
        ("message", " \n "),
        ("message", "x" * 5001),
        ("website", None),
    ],
)
def test_invalid_values_are_rejected(field: str, value: object) -> None:
    with pytest.raises(ValidationError) as exc_info:
        ContactForm.model_validate({**VALID, field: value})

    assert [error["loc"] for error in exc_info.value.errors()] == [(field,)]


@pytest.mark.parametrize("field", ["name", "email", "message"])
def test_required_fields(field: str) -> None:
    data = {key: value for key, value in VALID.items() if key != field}

    with pytest.raises(ValidationError):
        ContactForm.model_validate(data)


def test_maximum_lengths_are_accepted() -> None:
    form = ContactForm.model_validate(
        {**VALID, "name": "x" * 120, "phone": "1" * 40, "message": "y" * 5000}
    )

    assert len(form.name) == 120
    assert len(form.phone) == 40
    assert len(form.message) == 5000


@pytest.mark.parametrize("website", ["https://spam.example", " "])
def test_filled_honeypot_marks_form_as_spam(website: str) -> None:
    form = ContactForm.model_validate({**VALID, "website": website})

    assert form.is_spam is True
