def level(app, user="kari"):
    response = app.client.get(f"/user/level/{user}")
    assert response.status_code == 200, response.text
    return response.json()["level"]


# Given a user who chose A2 and later changed to B1
# When they open settings
# Then it shows B1
def test_settings_show_the_level_you_chose(app):
    app.choose_level("A2")
    assert level(app) == "A2"

    app.choose_level("B1")

    assert level(app) == "B1"


# Given two users
# When one of them changes level
# Then the other keeps theirs
def test_levels_are_kept_apart(app):
    app.choose_level("A2", user="ola")

    app.choose_level("B1", user="kari")

    assert level(app, "ola") == "A2"


# Given someone who never chose a level
# When they open settings
# Then it shows A1, the level RoD uses for them
def test_the_level_is_a1_until_you_choose(app):
    assert level(app) == "A1"
