# Ninja Mushroom Quest

A Python/Pygame edition of the side-scrolling ninja platform runner. The ninja auto-runs across procedurally generated floating platforms, double-jumps gaps, gathers mushrooms to charge a sword, and slides to slash red-cap enemies and multi-hit Mushroom Oni bosses. The game draws its characters, neon scenery, pickups, and effects in code; no art assets are needed.

## Features
- Auto-running platform movement, gravity, grounded landings, double-jump, gaps, spikes, and slide gates
- Mushroom-powered sword slashes, red-cap enemies, and multi-hit bosses with a health bar
- Coins, temporary shields, magnets, increasing levels, and a score/coins/slashes/powers HUD
- Persistent best score saved locally in `best_score.json`
- Keyboard, mouse, touch/swipe input, and on-screen jump and slide buttons
- Start/retry, pause, mute, fullscreen, and generated sound effects
- Procedural neon skyline and three color stages, with no external art assets

## Run the Python game

Requires Python 3.10 or newer. From this folder, install Pygame and start the game:

```text
python -m pip install -r requirements.txt
python game.py
```

On Windows, `Play Game.bat` starts the game after Pygame has been installed. The original browser edition is also retained in `index.html`, `script.js`, and `style.css` and can still be started with `Play In Browser.bat`.

## Standalone Windows 11 download

The website's **Download for Windows 11** button links to the latest GitHub release. If the site is hosted outside a GitHub Pages project URL, set the `github-repository` meta tag in `index.html` to `owner/repository`. To build and publish the 64-bit Windows executable, push a version tag such as `v1.0.0`; the `windows-release.yml` workflow creates a GitHub release containing `NinjaMushroomQuest.exe`. The executable is not code-signed, so Windows SmartScreen may show a warning.

```text
git tag v1.0.0
git push origin v1.0.0
```

Run the gameplay regression tests with `python -m unittest discover -s . -p "test_game_logic.py"`.

## Controls
- Jump / double-jump: Space, W, Up arrow, click/tap, or the Jump button
- Slide / slash: S, X, Down arrow, swipe down, or the Slide / Slash button
- Pause / resume: P or Escape
- Sound: M
- Fullscreen: F

The Python edition uses a 2D side-on presentation in place of the browser edition's Three.js 3D renderer; its gameplay systems and controls are retained.
