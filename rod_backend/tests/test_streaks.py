# Given a new user
# When they chat
# Then their streak is 1
def test_first_day_starts_the_streak(app):
    app.chat("Hei")

    assert app.streak() == 1


# Given a user who was already active today
# When they chat again
# Then the streak stays the same
def test_chatting_twice_in_a_day_counts_once(app, set_date):
    set_date("2027-03-01")
    app.chat("Hei")
    set_date("2027-03-02")
    app.chat("Hei")

    app.chat("Hei igjen")

    assert app.streak() == 2


# Given a user who was active on 31 December
# When they chat on 1 January
# Then the streak goes up by 1
def test_the_next_day_adds_one(app, set_date):
    set_date("2026-12-31")
    app.chat("Hei")

    set_date("2027-01-01")
    app.chat("Godt nytt år")

    assert app.streak() == 2


# Given a 5-day streak and one missed day
# When the user chats again
# Then the streak is back to 1
def test_a_missed_day_starts_over(app, set_date):
    for day in range(1, 6):
        set_date(f"2027-03-0{day}")
        app.chat("Hei")
    assert app.streak() == 5

    set_date("2027-03-07")
    app.chat("Hei")

    assert app.streak() == 1


# Given a user who was active yesterday
# When they win a word game
# Then the streak goes up by 1
def test_winning_a_word_game_counts(app, set_date):
    set_date("2027-03-01")
    app.chat("Hei")

    set_date("2027-03-02")
    app.win_word_game()

    assert app.streak() == 2


# Given a 2-day streak, and a user who was active yesterday
# When they open the app
# Then the streak is still 2, because they have all day to continue it
def test_the_streak_is_kept_until_the_day_is_over(app, set_date):
    set_date("2027-03-01")
    app.chat("Hei")
    set_date("2027-03-02")
    app.chat("Hei")

    set_date("2027-03-03")

    assert app.streak() == 2


# Given a 2-day streak and one missed day
# When the user opens the app, without chatting yet
# Then the streak is 0
def test_a_missed_day_shows_right_away(app, set_date):
    set_date("2027-03-01")
    app.chat("Hei")
    set_date("2027-03-02")
    app.chat("Hei")

    set_date("2027-03-04")

    assert app.streak() == 0
