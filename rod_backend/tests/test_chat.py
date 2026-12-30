from src.services.textgen_service import get_system_prompt


# Given someone who has never used RoD
# When they send "Hei"
# Then they get RoD's reply, and both messages are saved
def test_first_message_gets_a_reply_and_is_saved(app, rod):
    rod.answer = "Hei! Hva heter du?"

    reply = app.chat("Hei")

    assert reply["content"] == "Hei! Hva heter du?"
    assert app.messages(reply["conversation_id"]) == [
        {"role": "user", "content": "Hei"},
        {"role": "assistant", "content": "Hei! Hva heter du?"},
    ]


# Given a conversation with earlier messages
# When the user sends another one
# Then RoD sees the earlier messages in the right order
def test_rod_sees_earlier_messages_in_order(app, rod):
    rod.answer = "Hei! Hva heter du?"
    conversation = app.chat("Hei")["conversation_id"]

    reply = app.chat("Jeg heter Kari", conversation_id=conversation)

    assert reply["conversation_id"] == conversation
    instructions, *history = rod.requests[-1]
    assert history == [
        {"role": "user", "content": "Hei"},
        {"role": "assistant", "content": "Hei! Hva heter du?"},
        {"role": "user", "content": "Jeg heter Kari"},
    ]


# Given an existing conversation
# When the user starts a new chat
# Then RoD sees nothing from the old one
def test_new_chat_starts_without_the_old_messages(app, rod):
    old = app.chat("Jeg liker fotball")["conversation_id"]

    new = app.chat("Hei igjen", new_chat=True)["conversation_id"]

    assert new != old
    instructions, *history = rod.requests[-1]
    assert history == [{"role": "user", "content": "Hei igjen"}]


# Given two chats
# When the user sends a message in the older one
# Then it is saved there, RoD sees only that chat, and the newer one doesn't change
def test_an_older_chat_can_be_continued(app, rod):
    older = app.chat("Jeg liker fotball")["conversation_id"]
    newer = app.chat("Jeg liker kaffe", new_chat=True)["conversation_id"]
    newer_messages = app.messages(newer)

    reply = app.chat("Hvem vant kampen?", conversation_id=older)

    assert reply["conversation_id"] == older
    assert "Hvem vant kampen?" in str(app.messages(older))
    assert "Jeg liker fotball" in str(rod.requests[-1])
    assert "Jeg liker kaffe" not in str(rod.requests[-1])
    assert app.messages(newer) == newer_messages


# Given a user on level B1
# When they chat
# Then RoD gets the B1 instructions, not the beginner ones
def test_rod_follows_the_users_level(app, rod):
    app.choose_level("B1")

    app.chat("Hei")

    instructions = rod.requests[-1][0]["content"]
    assert instructions == get_system_prompt("B1")
    assert instructions != get_system_prompt("A1")


# Given a chat started from a news article
# When the user sends a first and a second message
# Then RoD knows the article both times
def test_rod_remembers_the_article(app, rod):
    article = {"title": "Ny bro i Hamar", "summary": "Broen åpner i mai."}

    conversation = app.chat("Hva synes du?", new_chat=True, article=article)["conversation_id"]
    app.chat("Når åpner den?", conversation_id=conversation)

    first, second = [str(request) for request in rod.requests]
    assert "Ny bro i Hamar" in first and "Broen åpner i mai." in first
    assert "Ny bro i Hamar" in second and "Broen åpner i mai." in second


# Given OpenAI doesn't answer
# When the user sends a message
# Then they get a friendly message instead of a crash, and their own message is saved
def test_ai_failure_gives_a_friendly_message(app, rod, checker):
    rod.is_down = True
    checker.is_down = True

    reply = app.chat("Hei")

    assert reply["content"].startswith("Beklager")
    assert app.messages(reply["conversation_id"]) == [{"role": "user", "content": "Hei"}]


# Given the AI answers with nothing at all
# When the user sends a message
# Then they get the same friendly message
def test_an_empty_reply_gives_a_friendly_message(app, rod):
    rod.answer = ""

    reply = app.chat("Hei")

    assert reply["content"].startswith("Beklager")


# Given OpenAI was down for the last message
# When it works again and the user sends another one
# Then RoD sees both messages from the user, but not the error message
def test_rod_never_sees_the_error_message(app, rod):
    rod.is_down = True
    failed = app.chat("Jeg heter Kari")
    rod.is_down = False

    app.chat("Er du der?", conversation_id=failed["conversation_id"])

    instructions, *history = rod.requests[-1]
    assert history == [
        {"role": "user", "content": "Jeg heter Kari"},
        {"role": "user", "content": "Er du der?"},
    ]
