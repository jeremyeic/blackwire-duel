# Blackwire

A two-player cyberpunk card duel for phones. One player is the **Syndicate**, a corporation guarding secret
projects behind firewalls. The other is the **Ghost**, a hacker who breaks in to steal them. First to 7 points wins.
The Syndicate can also win by flatlining the Ghost with damage; the Ghost wins if the Syndicate runs out of cards.

**Play:** https://jeremyeic.github.io/blackwire-duel/

Blackwire is an original game (names, cards, text and art) in the asymmetric "corporation vs. hacker" card-game genre.

## Ways to play
- **One phone:** pass and play, with a pass-the-phone screen that hides each side's cards.
- **Two phones online:** one phone taps *Host online* and shares the 5-character code; the other taps *Join online*.
  Moves travel through the game relay, a small Cloudflare Worker (`relay/` in the Games folder). No accounts.
- **Two phones by sound:** *Host by sound* / *Join by sound*. Moves are sent as short chirps from speaker to
  microphone using [ggwave](https://github.com/ggerganov/ggwave). No internet needed. Ultrasonic by default (near-silent); audible modes if ultrasonic misses.
  When sound is on, a small ↻ button in the top bar re-chirps the last move.
- **Game check:** the Connection menu shows a 4-letter code for the current game state. Both phones should match.
- **Turn alerts:** turn on in Connection (or Options on the home screen), subscribe to the shown topic in the free
  [ntfy app](https://ntfy.sh), and the other phone pushes a notification when it passes the turn to you (not when you
  already have the game open in front of you). Tapping it reopens that game in the browser and catches up on every move.
- Switch modes anytime from the menu: internet or sound on/off, one phone (the other watches live) and back, or
  upgrade a pass-and-play game to two phones.

## How sync works
Both phones build the same game from a seed derived from the game code, then replay the same short move codes.
Each move message (at most 16 characters) carries the game code, the move number and a checksum of the
resulting state, so a phone that falls out of step shows a warning and can ask for a resend. A phone that opens
an online game asks the other for any moves it missed.

The relay (https://game-relay.jeremyeichhorn.workers.dev) keeps a game's moves for 30 days after its last one, with no
daily limit. Turn alerts still go through ntfy.sh, which allows about 250 a day per network. If the phones ever
disagree, tap *Resend everything* in the Connection menu.

## Development
Everything lives in one file, `src/blackwire.src.html`, split into marked sections
(`/*@@ENGINE-BEGIN@@*/` ... `/*@@UI-END@@*/`). `python3 build.py` (needs Pillow) writes the site files next to it.
Tests: `python3 tests/run_engine.py` (rules engine, macOS jsc) and `tests/e2e.py` (Playwright, two simulated phones).

Build: 20261221-1251-b7e7790d
