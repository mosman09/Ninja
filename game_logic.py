"""Gameplay rules for Ninja Mushroom Quest, independent of the renderer."""

from dataclasses import dataclass
import math
import random


GRAVITY = 25.0
JUMP_SPEED = 10.6
SECOND_JUMP_SPEED = 9.1
RUN_START = 10.5
RUN_MAXIMUM = 17.0
WORLD_DEPTH = 4.0

PALETTES = (
    {"background": (6, 19, 15), "fog": (8, 26, 20), "accent": (35, 228, 158)},
    {"background": (13, 16, 27), "fog": (20, 22, 41), "accent": (168, 123, 255)},
    {"background": (26, 14, 22), "fog": (39, 18, 27), "accent": (255, 133, 95)},
)


@dataclass
class Player:
    x: float = 0.0
    y: float = 0.0
    vy: float = 0.0
    grounded: bool = True
    jumps: int = 0
    slide_timer: float = 0.0
    slash_timer: float = 0.0
    slash_sequence: int = 0
    sword_charges: int = 0
    shield: float = 0.0
    magnet: float = 0.0
    invulnerable: float = 0.0
    platform_top: float = 0.0


@dataclass
class Platform:
    start: float
    end: float
    top: float
    ordinal: int = 0


@dataclass
class Pickup:
    kind: str
    x: float
    y: float
    spin: float = 0.0
    got: bool = False


@dataclass
class Enemy:
    x: float
    y: float
    boss: bool = False
    health: int = 1
    max_health: int = 1
    dead: bool = False
    last_slash_sequence: int = -1


@dataclass
class Hazard:
    x: float
    y: float
    kind: str
    checked: bool = False
    dead: bool = False


@dataclass
class Particle:
    x: float
    y: float
    vx: float
    vy: float
    life: float
    color: str


class GameModel:
    """Auto-running platform-game state and collision rules."""

    def __init__(self, seed=None, best_score=0):
        self.random = random.Random(seed)
        self.best_score = max(0, int(best_score))
        self.audio_events = []
        self.state = "start"
        self.paused = False
        self.reset()

    def reset(self):
        self.score = 0
        self.collected_coins = 0
        self.defeated_enemies = 0
        self.boss_bonus = 0
        self.level = 1
        self.boss_spawned_level = 0
        self.elapsed = 0.0
        self.speed = RUN_START
        self.camera_x = 0.0
        self.platform_ordinal = 0
        self.next_platform_start = 12.0
        self.new_record = False
        self.player = Player()
        self.platforms = []
        self.pickups = []
        self.enemies = []
        self.hazards = []
        self.particles = []
        self.make_platform(-10.0, 12.0, 0.0, 0)
        self.populate_platform(self.platforms[0], 0)

    def emit(self, sound):
        self.audio_events.append(sound)

    def drain_audio_events(self):
        events, self.audio_events = self.audio_events, []
        return events

    def make_platform(self, start, end, top, ordinal=0):
        platform = Platform(start, end, top, ordinal)
        self.platforms.append(platform)
        return platform

    def make_coin(self, x, y):
        self.pickups.append(Pickup("coin", x, y, self.random.random() * 6.0))

    def make_powerup(self, x, y, kind):
        self.pickups.append(Pickup(kind, x, y, self.random.random() * 6.0))

    def make_enemy(self, x, y, boss=False):
        health = min(7, 3 + self.level // 3) if boss else 1
        enemy = Enemy(x, y, boss, health, health)
        self.enemies.append(enemy)
        return enemy

    def make_hazard(self, x, y, kind):
        hazard = Hazard(x, y, kind)
        self.hazards.append(hazard)
        return hazard

    def populate_platform(self, platform, ordinal):
        start, end, top = platform.start, platform.end, platform.top
        if ordinal == 0:
            self.make_powerup(max(start + 4.3, 3.2), top + 1.1, "mushroom")
        elif ordinal % 2 == 0:
            self.make_powerup(start + 3.1, top + 1.12, "mushroom")

        coin_start = max(start + 1.3, 5.45) if ordinal == 0 else start + 1.3
        for index in range(5):
            self.make_coin(coin_start + index * 1.25, top + 1.22 + (0.42 if index == 2 else 0))

        if ordinal > 1 and ordinal % 4 == 2:
            self.make_enemy(start + min(6.4, (end - start) * 0.64), top)
        if ordinal > 0 and ordinal % 5 == 3:
            self.make_hazard(start + (end - start) * 0.72, top, "spikes" if ordinal % 10 == 3 else "gate")
        if ordinal > 0 and ordinal % 3 == 1 and self.random.random() < 0.7:
            self.make_powerup(start + (end - start) * 0.78, top + 1.15,
                              "shield" if self.random.random() < 0.55 else "magnet")

    def ensure_platforms(self):
        while self.next_platform_start < self.player.x + 55.0:
            last = self.platforms[-1]
            gap = 1.35 + self.random.random() * 1.75
            start = last.end + gap
            top = max(-0.65, min(1.1, last.top + (self.random.random() - 0.48) * 1.25))
            length = 9.0 + self.random.random() * 3.7
            self.platform_ordinal += 1
            platform = self.make_platform(start, start + length, top, self.platform_ordinal)
            self.populate_platform(platform, self.platform_ordinal)
            self.next_platform_start = platform.end

    def spawn_boss(self):
        self.ensure_platforms()
        platform = next((item for item in self.platforms
                         if self.player.x + 12 < item.start < self.player.x + 54), self.platforms[-1])
        x = min(platform.end - 1.3, max(platform.start + 3.5, self.player.x + 27.0))
        self.make_enemy(x, platform.top, True)
        self.boss_spawned_level = self.level

    def add_burst(self, x, y, color, count=12):
        for _ in range(count):
            self.particles.append(Particle(
                x, y, (self.random.random() - 0.5) * 5.0,
                1.5 + self.random.random() * 4.0,
                0.55 + self.random.random() * 0.45, color,
            ))

    def start_game(self):
        self.reset()
        self.paused = False
        self.state = "play"
        self.emit("power")

    def end_game(self):
        if self.state != "play":
            return
        self.score = math.floor(max(0.0, self.player.x) * 4
                                + self.collected_coins * 10
                                + self.defeated_enemies * 50 + self.boss_bonus)
        self.state = "over"
        self.paused = False
        self.new_record = self.score > self.best_score
        if self.new_record:
            self.best_score = self.score
        self.emit("hit")

    def begin_jump(self):
        if self.state != "play":
            if self.state == "start":
                self.start_game()
            return
        if self.paused or self.player.jumps >= 2:
            return
        self.player.vy = JUMP_SPEED if self.player.jumps == 0 else SECOND_JUMP_SPEED
        self.player.jumps += 1
        self.player.grounded = False
        self.player.slide_timer = 0.0
        self.emit("jump")

    def begin_slide(self):
        if self.state != "play" or self.paused:
            return
        self.player.slide_timer = 0.62
        if self.player.sword_charges > 0:
            self.player.slash_timer = 0.42
            self.player.slash_sequence += 1
            self.emit("slash")

    def toggle_pause(self):
        if self.state == "play":
            self.paused = not self.paused

    def absorb_hit(self, item):
        if self.player.shield <= 0 or self.player.invulnerable > 0:
            return False
        self.player.shield = 0.0
        self.player.invulnerable = 1.1
        item.dead = True
        self.add_burst(item.x, item.y + 0.7, "blue", 18)
        self.emit("power")
        return True

    def land_on_platforms(self, old_y):
        if self.player.vy > 0:
            return
        for platform in self.platforms:
            overlaps_x = self.player.x + 0.34 > platform.start and self.player.x - 0.34 < platform.end
            crossed_top = old_y >= platform.top - 0.06 and self.player.y <= platform.top + 0.04
            if overlaps_x and crossed_top:
                self.player.y = platform.top
                self.player.vy = 0.0
                self.player.grounded = True
                self.player.jumps = 0
                self.player.platform_top = platform.top
                return

    def collect_pickups(self):
        for item in self.pickups:
            if item.got:
                continue
            distance_x = abs(item.x - self.player.x)
            magnet_reach = item.kind == "coin" and self.player.magnet > 0 and distance_x < 7.5
            reach_x = 7.5 if magnet_reach else 0.82
            reach_y = 3.6 if magnet_reach else 1.55
            if distance_x >= reach_x or abs(item.y - (self.player.y + 1.08)) >= reach_y:
                continue
            item.got = True
            if item.kind == "coin":
                self.collected_coins += 1
                self.add_burst(item.x, item.y, "gold", 5)
                self.emit("coin")
            else:
                if item.kind == "mushroom":
                    self.player.sword_charges = min(12, self.player.sword_charges + 1)
                elif item.kind == "shield":
                    self.player.shield = 10.0
                else:
                    self.player.magnet = 10.0
                self.add_burst(item.x, item.y, "blue" if item.kind == "shield" else "red", 14)
                self.emit("power")
        self.pickups = [item for item in self.pickups if not item.got and item.x > self.player.x - 18]

    def resolve_enemy_collisions(self):
        for enemy in self.enemies:
            if enemy.dead:
                continue
            dx = enemy.x - self.player.x
            dy = abs(enemy.y - self.player.y)
            within_slash = abs(dx) < (3.05 if enemy.boss else 2.35) and dy < (2.4 if enemy.boss else 1.8)
            if (within_slash and self.player.slash_timer > 0 and self.player.sword_charges > 0
                    and enemy.last_slash_sequence != self.player.slash_sequence):
                enemy.last_slash_sequence = self.player.slash_sequence
                self.player.sword_charges -= 1
                enemy.health -= 1
                self.add_burst(enemy.x, enemy.y + 1, "gold" if enemy.health <= 0 else "red",
                               18 if enemy.boss else 14)
                if enemy.health <= 0:
                    enemy.dead = True
                    self.defeated_enemies += 1
                    if enemy.boss:
                        self.boss_bonus += 220
                    self.emit("defeat")
                else:
                    self.emit("hit")

            contact = abs(dx) < (1.35 if enemy.boss else 0.74) and dy < 0.55
            if enemy.boss and not enemy.dead and 0 < dx < 2.7 and self.player.y <= enemy.y + 0.25:
                self.player.x = min(self.player.x, enemy.x - 2.7)
            if contact and not enemy.dead and self.player.invulnerable <= 0:
                if not enemy.boss and self.player.y > enemy.y + 1.15:
                    continue
                if not self.absorb_hit(enemy):
                    self.end_game()
                    return
        self.enemies = [enemy for enemy in self.enemies if not enemy.dead and enemy.x > self.player.x - 22]

    def resolve_hazards(self):
        for hazard in self.hazards:
            if (hazard.checked or abs(hazard.x - self.player.x) > 0.83
                    or abs(hazard.y - self.player.y) > 0.48):
                continue
            hazard.checked = True
            cleared = ((hazard.kind == "gate" and (self.player.slide_timer > 0.06
                                                     or self.player.y > hazard.y + 1.8))
                       or (hazard.kind == "spikes" and self.player.y > hazard.y + 0.92))
            if not cleared and self.player.invulnerable <= 0 and not self.absorb_hit(hazard):
                self.end_game()
                return
        self.hazards = [hazard for hazard in self.hazards if hazard.x > self.player.x - 16]

    def update(self, delta_time):
        if self.state != "play" or self.paused:
            return
        delta_time = max(0.0, min(0.04, delta_time))
        self.elapsed += delta_time
        player = self.player
        player.slide_timer = max(0.0, player.slide_timer - delta_time)
        player.slash_timer = max(0.0, player.slash_timer - delta_time)
        player.shield = max(0.0, player.shield - delta_time)
        player.magnet = max(0.0, player.magnet - delta_time)
        player.invulnerable = max(0.0, player.invulnerable - delta_time)

        old_y = player.y
        active_boss = next((enemy for enemy in self.enemies if enemy.boss and not enemy.dead), None)
        player.x += self.speed * delta_time
        if active_boss and active_boss.x - player.x < 2.7 and active_boss.x > player.x:
            player.x = active_boss.x - 2.7
        player.vy -= GRAVITY * delta_time
        player.y += player.vy * delta_time
        player.grounded = False
        self.land_on_platforms(old_y)
        self.ensure_platforms()
        self.collect_pickups()
        self.resolve_enemy_collisions()
        self.resolve_hazards()
        if self.state != "play":
            return
        if player.y < -5.0:
            self.end_game()
            return

        self.speed = min(RUN_MAXIMUM, RUN_START + (self.level - 1) * 0.38 + self.elapsed * 0.022)
        self.score = math.floor(max(0.0, player.x) * 4 + self.collected_coins * 10
                                + self.defeated_enemies * 50 + self.boss_bonus)
        next_level = 1 + math.floor(self.score / 420)
        if next_level > self.level:
            self.level = next_level
            self.emit("level")
            if self.level >= 3 and self.level % 3 == 0 and self.boss_spawned_level < self.level:
                self.spawn_boss()
        if self.level >= 3 and self.level % 3 == 0 and self.boss_spawned_level < self.level:
            self.spawn_boss()

        for particle in self.particles:
            particle.life -= delta_time
            particle.x += particle.vx * delta_time
            particle.y += particle.vy * delta_time
            particle.vy -= 8.0 * delta_time
        self.particles = [particle for particle in self.particles if particle.life > 0]
        self.platforms = [platform for platform in self.platforms if platform.end > player.x - 18]
        self.camera_x += (player.x + 3.5 - self.camera_x) * min(1.0, delta_time * 3.2)
