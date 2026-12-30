import pytest

# The four ways to reach a conversation
WAYS_IN = {
    "read": lambda c, user, id: c.get(f"/chat/{id}", params={"user_id": user}),
    "corrections": lambda c, user, id: c.get(f"/feedback/{id}", params={"user_id": user}),
    "rename": lambda c, user, id: c.patch(f"/conversations/{id}", json={"user_id": user, "title": "Hacked"}),
    "write": lambda c, user, id: c.post("/chat", json={"user_id": user, "message": "Hacked", "conversation_id": id}),
}


# Given Kari has a chat
# When Ola tries to read it, see its corrections, rename it or write in it
# Then he gets the same "not found" as for a chat that doesn't exist
@pytest.mark.parametrize("way_in", WAYS_IN)
def test_other_users_can_not_reach_a_chat(app, way_in):
    karis_chat = app.chat("Jeg heter Kari", user="kari")["conversation_id"]
    app.chat("Jeg heter Ola", user="ola")

    refused = WAYS_IN[way_in](app.client, "ola", karis_chat)
    missing = WAYS_IN[way_in](app.client, "ola", 9999)

    assert refused.status_code == missing.status_code == 404
    assert refused.json() == missing.json()


# Given Ola tries to write in and rename Kari's chat
# When Kari opens it
# Then nothing has changed, and no AI was paid for
def test_a_refused_message_changes_nothing(app, rod, checker):
    karis_chat = app.chat("Jeg heter Kari", user="kari")["conversation_id"]
    messages, history = app.messages(karis_chat), app.history()
    paid_calls = len(rod.requests) + len(checker.requests)

    WAYS_IN["write"](app.client, "ola", karis_chat)
    WAYS_IN["rename"](app.client, "ola", karis_chat)

    assert app.messages(karis_chat) == messages
    assert app.history() == history
    assert len(rod.requests) + len(checker.requests) == paid_calls


# Given a request that doesn't say who is asking
# When it tries to read a chat
# Then it is refused
def test_you_have_to_say_who_you_are(app):
    chat = app.chat("Hei")["conversation_id"]

    assert app.client.get(f"/chat/{chat}").status_code == 422
    assert app.client.get(f"/feedback/{chat}").status_code == 422


# Given Kari has a chat
# When she renames it
# Then the new name shows in her history
def test_you_can_rename_your_own_chat(app):
    chat = app.chat("Hei")["conversation_id"]

    app.rename(chat, "Første samtale")

    assert [c["title"] for c in app.history()] == ["Første samtale"]
