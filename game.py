"""Pygame desktop edition of Ninja Mushroom Quest."""

import json
import math
import os
from pathlib import Path
import random
import struct
import sys

import pygame

from game_logic import GameModel, PALETTES


WIDTH = 1280
HEIGHT = 720
WORLD_SCALE = HEIGHT / 10.7
CAMERA_Y = 3.05
DATA_FILE = (
    Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "Ninja Mushroom Quest" / "best_score.json"
    if getattr(sys, "frozen", False)
    else Path(__file__).with_name("best_score.json")
)


def load_best_score():
    try:
        return max(0, int(json.loads(DATA_FILE.read_text(encoding="utf-8")).get("best", 0)))
    except (OSError, ValueError, TypeError, AttributeError, json.JSONDecodeError):
        return 0


def save_best_score(score):
    try:
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        DATA_FILE.write_text(json.dumps({"best": int(score)}, indent=2), encoding="utf-8")
    except OSError:
        pass


class SoundPlayer:
    """Small generated arcade tones; gracefully falls back to silence."""

    def __init__(self):
        self.muted = False
        self.available = False
        self.sounds = {}
        try:
            pygame.mixer.init(frequency=22050, size=-16, channels=1, buffer=512)
            self.available = True
        except pygame.error:
            return
        specs = {
            "jump": ((340, 0.14, "square", 0.07),),
            "coin": ((880, 0.08, "square", 0.1), (1320, 0.09, "triangle", 0.07)),
            "power": ((520, 0.12, "triangle", 0.1), (790, 0.16, "triangle", 0.09)),
            "slash": ((920, 0.08, "sawtooth", 0.11), (520, 0.11, "triangle", 0.075)),
            "hit": ((115, 0.33, "sawtooth", 0.17),),
            "defeat": ((760, 0.1, "triangle", 0.1), (1080, 0.14, "triangle", 0.1)),
            "level": ((660, 0.21, "triangle", 0.1),),
        }
        for name, tones in specs.items():
            self.sounds[name] = [self.make_tone(*tone) for tone in tones]

    @staticmethod
    def make_tone(frequency, duration, waveform, volume):
        sample_rate = 22050
        frames = int(sample_rate * duration)
        data = bytearray(frames * 2)
        for index in range(frames):
            time = index / sample_rate
            phase = (time * frequency) % 1.0
            if waveform == "square":
                wave = 1.0 if phase < 0.5 else -1.0
            elif waveform == "sawtooth":
                wave = 2.0 * phase - 1.0
            else:
                wave = math.sin(2.0 * math.pi * phase)
            fade = max(0.001, 1.0 - index / frames)
            struct.pack_into("<h", data, index * 2, int(32767 * volume * fade * wave))
        return pygame.mixer.Sound(buffer=bytes(data))

    def play(self, name):
        if self.available and not self.muted:
            for sound in self.sounds.get(name, ()):
                sound.play()


class GameApp:
    def __init__(self):
        pygame.init()
        pygame.display.set_caption("Ninja Mushroom Quest")
        self.display = pygame.display.set_mode((WIDTH, HEIGHT), pygame.RESIZABLE)
        self.canvas = pygame.Surface((WIDTH, HEIGHT))
        self.clock = pygame.time.Clock()
        self.font = pygame.font.SysFont("trebuchetms, verdana, arial", 24, bold=True)
        self.small_font = pygame.font.SysFont("trebuchetms, verdana, arial", 18, bold=True)
        self.tiny_font = pygame.font.SysFont("trebuchetms, verdana, arial", 14, bold=True)
        self.title_font = pygame.font.SysFont("trebuchetms, verdana, arial", 42, bold=True)
        self.sound = SoundPlayer()
        self.model = GameModel(best_score=load_best_score())
        self.saved_best_score = self.model.best_score
        self.fullscreen = False
        self.pointer_start = None
        self.buttons = {}
        self.running = True

    @staticmethod
    def world_to_screen(x, y, camera_x):
        return (int(WIDTH / 2 + (x - camera_x) * WORLD_SCALE),
                int(HEIGHT / 2 - (y - CAMERA_Y) * WORLD_SCALE))

    def set_button(self, name, rect, label, active=False, font=None):
        pygame.draw.rect(self.canvas, (8, 37, 29) if not active else (18, 83, 61), rect, border_radius=12)
        pygame.draw.rect(self.canvas, (67, 220, 164), rect, width=2, border_radius=12)
        text = (font or self.small_font).render(label, True, (237, 255, 247))
        self.canvas.blit(text, text.get_rect(center=rect.center))
        self.buttons[name] = pygame.Rect(rect)

    def draw_background(self):
        stage = PALETTES[(self.model.level - 1) % len(PALETTES)]
        self.canvas.fill(stage["background"])
        glow = pygame.Surface((WIDTH, HEIGHT), pygame.SRCALPHA)
        pygame.draw.ellipse(glow, (*stage["accent"], 24), (WIDTH // 5, -280, WIDTH * 3 // 5, 610))
        self.canvas.blit(glow, (0, 0))

        moon = (WIDTH - int((self.model.camera_x * 0.16) % (WIDTH + 180)), 150)
        pygame.draw.circle(self.canvas, (*stage["accent"], 45), moon, 78)
        pygame.draw.circle(self.canvas, stage["accent"], moon, 48, 2)

        parallax_x = self.model.camera_x * 0.28
        first_building = math.floor((parallax_x - WIDTH / (2 * WORLD_SCALE)) / 7.5) - 2
        last_building = math.ceil((parallax_x + WIDTH / (2 * WORLD_SCALE)) / 7.5) + 2
        for index in range(first_building, last_building + 1):
            rng = random.Random(index + 842)
            x = index * 7.5 + rng.uniform(-1.5, 1.5)
            width = rng.uniform(2.8, 6.7)
            height = rng.uniform(3.2, 7.8)
            screen_x = int(WIDTH / 2 + (x - parallax_x) * WORLD_SCALE)
            base_y = self.world_to_screen(x, -1.8, parallax_x)[1]
            building_height = int(height * WORLD_SCALE * 0.62)
            building_width = max(24, int(width * WORLD_SCALE * 0.62))
            building = pygame.Rect(screen_x - building_width // 2, base_y - building_height,
                                   building_width, building_height)
            pygame.draw.rect(self.canvas, stage["fog"], building)
            pygame.draw.line(self.canvas, (14, 74, 56), building.topleft, building.topright, 2)
            cols = max(1, building_width // 22)
            rows = max(1, building_height // 34)
            for row in range(rows):
                for col in range(cols):
                    if rng.random() > 0.48:
                        wx = building.left + 8 + col * 19
                        wy = building.top + 10 + row * 28
                        pygame.draw.rect(self.canvas, stage["accent"], (wx, wy, 5, 10), border_radius=2)

        floor_y = self.world_to_screen(0, -3.72, self.model.camera_x)[1]
        pygame.draw.line(self.canvas, (13, 61, 47), (0, floor_y), (WIDTH, floor_y), 2)
        for index in range(-16, 18):
            x = int(WIDTH / 2 + (index * 8 - self.model.camera_x % 8) * WORLD_SCALE)
            pygame.draw.line(self.canvas, (12, 49, 39), (x, floor_y - 1), (x, HEIGHT), 1)

    def draw_platform(self, platform):
        left, top = self.world_to_screen(platform.start, platform.top, self.model.camera_x)
        right, _ = self.world_to_screen(platform.end, platform.top, self.model.camera_x)
        if right < -20 or left > WIDTH + 20:
            return
        side_height = int(0.54 * WORLD_SCALE)
        rect = pygame.Rect(left, top, max(1, right - left), side_height)
        pygame.draw.rect(self.canvas, (13, 42, 34), rect, border_radius=3)
        pygame.draw.rect(self.canvas, (29, 90, 68), (left, top, right - left, 7), border_radius=2)
        accent = PALETTES[(self.model.level - 1) % len(PALETTES)]["accent"]
        pygame.draw.line(self.canvas, accent, (left, top + 2), (right, top + 2), 3)
        pygame.draw.line(self.canvas, (12, 97, 70), (left, top + side_height - 5),
                         (right, top + side_height - 5), 2)

    def draw_pickup(self, item):
        bob = math.sin(self.model.elapsed * 3 + item.spin) * 0.12
        x, y = self.world_to_screen(item.x, item.y + bob, self.model.camera_x)
        if item.kind == "coin":
            pygame.draw.circle(self.canvas, (255, 196, 60), (x, y), 16, 5)
            pygame.draw.circle(self.canvas, (255, 238, 157), (x, y), 7)
            pygame.draw.line(self.canvas, (255, 238, 157), (x, y - 10), (x, y + 10), 2)
        elif item.kind == "mushroom":
            pygame.draw.rect(self.canvas, (255, 236, 206), (x - 6, y - 1, 12, 19), border_radius=4)
            pygame.draw.ellipse(self.canvas, (255, 93, 196), (x - 19, y - 16, 38, 25))
            pygame.draw.circle(self.canvas, (255, 244, 224), (x - 7, y - 7), 3)
            pygame.draw.circle(self.canvas, (255, 244, 224), (x + 7, y - 8), 3)
        elif item.kind == "shield":
            pygame.draw.circle(self.canvas, (80, 207, 255), (x, y), 15)
            pygame.draw.circle(self.canvas, (207, 250, 255), (x, y), 21, 3)
        else:
            pygame.draw.circle(self.canvas, (195, 110, 255), (x, y), 19, 4)
            pygame.draw.line(self.canvas, (255, 215, 91), (x - 8, y), (x + 12, y), 5)

    def draw_hazard(self, hazard):
        x, y = self.world_to_screen(hazard.x, hazard.y, self.model.camera_x)
        if hazard.dead:
            return
        if hazard.kind == "spikes":
            for offset in (-22, 0, 22):
                pygame.draw.polygon(self.canvas, (255, 119, 98),
                                    ((x + offset - 12, y), (x + offset, y - 46), (x + offset + 12, y)))
            pygame.draw.rect(self.canvas, (157, 36, 49), (x - 40, y - 4, 80, 9), border_radius=3)
        else:
            pygame.draw.rect(self.canvas, (30, 65, 60), (x - 43, y - 99, 14, 105), border_radius=3)
            pygame.draw.rect(self.canvas, (30, 65, 60), (x + 29, y - 99, 14, 105), border_radius=3)
            pygame.draw.rect(self.canvas, (30, 65, 60), (x - 48, y - 104, 96, 15), border_radius=4)
            pygame.draw.line(self.canvas, (54, 247, 177), (x - 41, y - 99), (x - 41, y - 4), 3)
            pygame.draw.line(self.canvas, (54, 247, 177), (x + 41, y - 99), (x + 41, y - 4), 3)

    def draw_enemy(self, enemy):
        x, y = self.world_to_screen(enemy.x, enemy.y, self.model.camera_x)
        size = 1.55 if enemy.boss else 1.0
        radius = int(26 * size)
        pygame.draw.ellipse(self.canvas, (21, 45, 40), (x - radius, y - radius, radius * 2, radius))
        pygame.draw.rect(self.canvas, (220, 222, 197), (x - radius // 2, y - radius * 2,
                                                       radius, radius * 2), border_radius=8)
        pygame.draw.ellipse(self.canvas, (236, 56, 83), (x - radius - 5, y - radius * 2 - 20,
                                                         radius * 2 + 10, int(radius * 1.15)))
        for offset in (-radius // 2, radius // 2):
            pygame.draw.circle(self.canvas, (255, 240, 224), (x + offset, y - radius * 2 - 8),
                               max(3, int(5 * size)))
        pygame.draw.circle(self.canvas, (221, 255, 244), (x - 8, y - radius), 5)
        pygame.draw.circle(self.canvas, (221, 255, 244), (x + 8, y - radius), 5)
        if enemy.boss:
            pygame.draw.polygon(self.canvas, (255, 204, 70),
                                ((x, y - radius * 2 - 43), (x - 9, y - radius * 2 - 17),
                                 (x + 9, y - radius * 2 - 17)))

    def draw_ninja(self):
        player = self.model.player
        x, foot = self.world_to_screen(player.x, player.y, self.model.camera_x)
        if player.invulnerable > 0 and int(self.model.elapsed * 16) % 2:
            return
        running = player.grounded and player.slide_timer <= 0
        stride = math.sin(self.model.elapsed * (9 + self.model.speed * 0.2)) * 18 if running else 0
        if player.shield > 0:
            pygame.draw.circle(self.canvas, (74, 190, 255), (x, foot - 58), 52, 2)
        if player.slide_timer > 0:
            pygame.draw.ellipse(self.canvas, (20, 32, 38), (x - 39, foot - 43, 74, 36))
            pygame.draw.circle(self.canvas, (23, 24, 39), (x + 22, foot - 38), 22)
            pygame.draw.rect(self.canvas, (237, 60, 94), (x + 2, foot - 58, 39, 8), border_radius=4)
        else:
            pygame.draw.line(self.canvas, (29, 37, 41), (x - 10, foot - 36),
                             (x - 18 + int(stride), foot - 3), 14)
            pygame.draw.line(self.canvas, (29, 37, 41), (x + 10, foot - 36),
                             (x + 18 - int(stride), foot - 3), 14)
            pygame.draw.rect(self.canvas, (28, 54, 49), (x - 22, foot - 83, 44, 54), border_radius=13)
            pygame.draw.rect(self.canvas, (241, 53, 89), (x - 24, foot - 55, 48, 8), border_radius=3)
            pygame.draw.circle(self.canvas, (24, 24, 39), (x, foot - 99), 26)
            pygame.draw.rect(self.canvas, (237, 56, 88), (x - 24, foot - 117, 48, 8), border_radius=3)
            pygame.draw.rect(self.canvas, (11, 14, 22), (x - 18, foot - 98, 36, 15), border_radius=5)
            pygame.draw.line(self.canvas, (187, 255, 231), (x - 11, foot - 94),
                             (x - 4, foot - 95), 3)
            pygame.draw.line(self.canvas, (187, 255, 231), (x + 5, foot - 95),
                             (x + 12, foot - 94), 3)
            pygame.draw.polygon(self.canvas, (237, 56, 88),
                                ((x - 18, foot - 79), (x - 67, foot - 94),
                                 (x - 75, foot - 88), (x - 28, foot - 67)))

        sword_angle = (-1.8 + (1 - player.slash_timer / 0.42) * 2.5
                       if player.slash_timer > 0 else -0.55)
        sword_x, sword_y = x + 17, foot - (43 if player.slide_timer > 0 else 76)
        length = 72
        tip = (int(sword_x + math.cos(sword_angle) * length),
               int(sword_y + math.sin(sword_angle) * length))
        if player.sword_charges > 0 or player.slash_timer > 0:
            pygame.draw.line(self.canvas, (65, 255, 201), (sword_x, sword_y), tip, 12)
        pygame.draw.line(self.canvas, (235, 255, 250), (sword_x, sword_y), tip, 5)
        pygame.draw.line(self.canvas, (255, 205, 79), (sword_x - 8, sword_y + 5),
                         (sword_x + 8, sword_y - 5), 5)

    def draw_particles(self):
        colors = {"gold": (255, 207, 82), "blue": (90, 211, 255),
                  "red": (255, 91, 126), "mushroom": (255, 123, 213)}
        for particle in self.model.particles:
            x, y = self.world_to_screen(particle.x, particle.y, self.model.camera_x)
            pygame.draw.circle(self.canvas, colors.get(particle.color, (255, 255, 255)),
                               (x, y), max(2, int(5 * min(1.0, particle.life))))

    def draw_hud(self):
        stats = (("SCORE", str(self.model.score)),
                 ("BEST", str(max(self.model.best_score, self.model.score))),
                 ("SLASHES", str(self.model.defeated_enemies)),
                 ("COINS", str(self.model.collected_coins)),
                 ("LEVEL", f"LV {self.model.level}"))
        x = 22
        for label, value in stats:
            width = 126 if label != "SLASHES" else 142
            rect = pygame.Rect(x, 20, width, 59)
            pygame.draw.rect(self.canvas, (4, 25, 21), rect, border_radius=10)
            pygame.draw.rect(self.canvas, (30, 91, 71), rect, 1, border_radius=10)
            self.canvas.blit(self.tiny_font.render(label, True, (143, 207, 181)), (x + 12, 27))
            self.canvas.blit(self.small_font.render(value, True, (236, 255, 247)), (x + 12, 48))
            x += width + 9

        powers = [f"SWORD ×{self.model.player.sword_charges}"]
        if self.model.player.shield > 0:
            powers.append(f"SHIELD {math.ceil(self.model.player.shield)}s")
        if self.model.player.magnet > 0:
            powers.append(f"MAGNET {math.ceil(self.model.player.magnet)}s")
        power_label = "  ·  ".join(powers)
        text = self.small_font.render(power_label, True, (147, 255, 212))
        self.canvas.blit(text, (22, 91))

        boss = next((enemy for enemy in self.model.enemies
                     if enemy.boss and not enemy.dead and enemy.x - self.model.player.x < 48), None)
        if boss:
            bar = pygame.Rect(WIDTH // 2 - 190, 102, 380, 20)
            pygame.draw.rect(self.canvas, (13, 31, 31), bar, border_radius=8)
            fill = bar.copy()
            fill.width = int(bar.width * boss.health / boss.max_health)
            pygame.draw.rect(self.canvas, (255, 74, 107), fill, border_radius=8)
            pygame.draw.rect(self.canvas, (255, 192, 207), bar, 2, border_radius=8)
            title = self.small_font.render(f"MUSHROOM ONI  {boss.health} / {boss.max_health}",
                                           True, (255, 237, 241))
            self.canvas.blit(title, title.get_rect(center=(WIDTH // 2, 89)))

    def draw_overlay(self, eyebrow, title, lines, button_name, button_label):
        veil = pygame.Surface((WIDTH, HEIGHT), pygame.SRCALPHA)
        veil.fill((1, 8, 8, 178))
        self.canvas.blit(veil, (0, 0))
        panel = pygame.Rect(WIDTH // 2 - 310, HEIGHT // 2 - 185, 620, 370)
        pygame.draw.rect(self.canvas, (5, 28, 24), panel, border_radius=22)
        pygame.draw.rect(self.canvas, (56, 173, 130), panel, 2, border_radius=22)
        eyebrow_surface = self.tiny_font.render(eyebrow.upper(), True, (104, 239, 185))
        self.canvas.blit(eyebrow_surface, eyebrow_surface.get_rect(center=(WIDTH // 2, panel.y + 46)))
        title_surface = self.title_font.render(title, True, (238, 255, 247))
        self.canvas.blit(title_surface, title_surface.get_rect(center=(WIDTH // 2, panel.y + 100)))
        for index, line in enumerate(lines):
            surface = self.small_font.render(line, True, (183, 215, 202))
            self.canvas.blit(surface, surface.get_rect(center=(WIDTH // 2, panel.y + 158 + index * 27)))
        button = pygame.Rect(WIDTH // 2 - 112, panel.bottom - 80, 224, 52)
        self.set_button(button_name, button, button_label, active=True, font=self.font)

    def draw_ui(self):
        self.buttons = {}
        self.set_button("sound", pygame.Rect(WIDTH - 350, 22, 102, 44),
                        "Sound off" if self.sound.muted else "Sound on")
        self.set_button("pause", pygame.Rect(WIDTH - 237, 22, 98, 44),
                        "Resume" if self.model.paused else "Pause")
        self.set_button("fullscreen", pygame.Rect(WIDTH - 128, 22, 108, 44),
                        "Exit full" if self.fullscreen else "Fullscreen")

        self.draw_hud()
        if self.model.state == "start":
            self.draw_overlay("Neon arcade · platform run", "Eat. Grow. Slash.",
                              ("Auto-run, jump, and double-jump across floating platforms.",
                               "Collect mushrooms to charge your sword; slide to slash foes.",
                               "Avoid spikes and gates, gather coins, and beat the Oni."),
                              "primary", "Start quest")
        elif self.model.state == "over":
            best_line = "NEW PERSONAL BEST" if self.model.new_record else f"BEST {self.model.best_score}"
            self.draw_overlay("Run complete", "The quest continues.",
                              (f"Score {self.model.score}     Coins {self.model.collected_coins}"
                               f"     Slashes {self.model.defeated_enemies}", best_line),
                              "primary", "Run it back")
        elif self.model.paused:
            self.draw_overlay("Take a breath", "Run paused.",
                              ("Press P or Escape, or tap Resume when you’re ready.",),
                              "primary", "Resume")

        self.set_button("jump", pygame.Rect(WIDTH - 190, HEIGHT - 88, 170, 64), "JUMP")
        self.set_button("slide", pygame.Rect(WIDTH - 378, HEIGHT - 88, 174, 64), "SLIDE / SLASH")

    def render(self):
        self.draw_background()
        for platform in self.model.platforms:
            self.draw_platform(platform)
        for hazard in self.model.hazards:
            self.draw_hazard(hazard)
        for item in self.model.pickups:
            self.draw_pickup(item)
        for enemy in self.model.enemies:
            if not enemy.dead:
                self.draw_enemy(enemy)
        self.draw_particles()
        self.draw_ninja()
        self.draw_ui()

        display_size = self.display.get_size()
        if display_size != (WIDTH, HEIGHT):
            pygame.transform.smoothscale(self.canvas, display_size, self.display)
        else:
            self.display.blit(self.canvas, (0, 0))
        pygame.display.flip()

    def logical_position(self, position):
        width, height = self.display.get_size()
        return int(position[0] * WIDTH / width), int(position[1] * HEIGHT / height)

    def activate_button(self, name):
        if name == "sound":
            self.sound.muted = not self.sound.muted
        elif name == "pause":
            self.model.toggle_pause()
        elif name == "fullscreen":
            self.toggle_fullscreen()
        elif name == "jump":
            self.model.begin_jump()
        elif name == "slide":
            self.model.begin_slide()
        elif name == "primary":
            if self.model.state == "start" or self.model.state == "over":
                self.model.start_game()
            elif self.model.paused:
                self.model.toggle_pause()

    def handle_pointer_up(self, position):
        position = self.logical_position(position)
        for name, rect in self.buttons.items():
            if rect.collidepoint(position):
                self.activate_button(name)
                return
        if self.model.state == "start":
            self.model.begin_jump()
            return
        if self.model.state == "over":
            return
        if self.model.paused:
            return
        if self.pointer_start:
            start = self.logical_position(self.pointer_start)
            if position[1] - start[1] > 24:
                self.model.begin_slide()
            else:
                self.model.begin_jump()
        self.pointer_start = None

    def toggle_fullscreen(self):
        try:
            if self.fullscreen:
                self.display = pygame.display.set_mode((WIDTH, HEIGHT), pygame.RESIZABLE)
                self.fullscreen = False
            else:
                self.display = pygame.display.set_mode((0, 0), pygame.FULLSCREEN)
                self.fullscreen = True
        except pygame.error:
            self.fullscreen = False

    def handle_key(self, key):
        if key in (pygame.K_SPACE, pygame.K_w, pygame.K_UP):
            self.model.begin_jump()
        elif key in (pygame.K_s, pygame.K_x, pygame.K_DOWN):
            self.model.begin_slide()
        elif key in (pygame.K_p, pygame.K_ESCAPE):
            self.model.toggle_pause()
        elif key == pygame.K_m:
            self.sound.muted = not self.sound.muted
        elif key == pygame.K_f:
            self.toggle_fullscreen()

    def run(self):
        while self.running:
            delta_time = min(0.04, self.clock.tick(60) / 1000.0)
            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    self.running = False
                elif event.type == pygame.KEYDOWN and not event.repeat:
                    self.handle_key(event.key)
                elif event.type == pygame.MOUSEBUTTONDOWN and event.button == 1:
                    self.pointer_start = event.pos
                elif event.type == pygame.MOUSEBUTTONUP and event.button == 1:
                    self.handle_pointer_up(event.pos)
                elif event.type == pygame.FINGERDOWN:
                    width, height = self.display.get_size()
                    self.pointer_start = (event.x * width, event.y * height)
                elif event.type == pygame.FINGERUP:
                    width, height = self.display.get_size()
                    self.handle_pointer_up((event.x * width, event.y * height))
                elif event.type == pygame.VIDEORESIZE and not self.fullscreen:
                    self.display = pygame.display.set_mode(event.size, pygame.RESIZABLE)

            self.model.update(delta_time)
            if self.model.new_record and self.model.best_score != self.saved_best_score:
                save_best_score(self.model.best_score)
                self.saved_best_score = self.model.best_score
            for sound in self.model.drain_audio_events():
                self.sound.play(sound)
            self.render()

        pygame.quit()
        return 0


def main():
    try:
        return GameApp().run()
    except pygame.error as error:
        print(f"Could not start Ninja Mushroom Quest: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())