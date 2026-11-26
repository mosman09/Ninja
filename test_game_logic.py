"""Focused regression tests for the platform game's core rules."""

import unittest

from game_logic import GameModel


class GameLogicTests(unittest.TestCase):
    def setUp(self):
        self.game = GameModel(seed=7, best_score=100)
        self.game.start_game()

    def test_double_jump_allows_exactly_two_jumps(self):
        self.game.begin_jump()
        self.assertEqual(self.game.player.jumps, 1)
        self.assertAlmostEqual(self.game.player.vy, 10.6)

        self.game.begin_jump()
        self.assertEqual(self.game.player.jumps, 2)
        self.assertAlmostEqual(self.game.player.vy, 9.1)

        self.game.begin_jump()
        self.assertEqual(self.game.player.jumps, 2)
        self.assertAlmostEqual(self.game.player.vy, 9.1)

    def test_pickups_charge_sword_and_activate_timed_powers(self):
        self.game.pickups = []
        self.game.make_coin(0.3, 1.08)
        self.game.make_powerup(0.3, 1.08, "mushroom")
        self.game.make_powerup(0.3, 1.08, "shield")
        self.game.make_powerup(0.3, 1.08, "magnet")

        self.game.collect_pickups()

        self.assertEqual(self.game.collected_coins, 1)
        self.assertEqual(self.game.player.sword_charges, 1)
        self.assertEqual(self.game.player.shield, 10)
        self.assertEqual(self.game.player.magnet, 10)
        self.assertEqual(self.game.pickups, [])

    def test_magnet_collects_coins_from_a_distance(self):
        self.game.pickups = []
        self.game.player.magnet = 10
        self.game.make_coin(5, 2)

        self.game.collect_pickups()

        self.assertEqual(self.game.collected_coins, 1)
        self.assertEqual(self.game.pickups, [])

    def test_slash_defeats_regular_enemy_and_consumes_one_charge(self):
        enemy = self.game.make_enemy(1.5, 0)
        self.game.player.sword_charges = 1

        self.game.begin_slide()
        self.game.resolve_enemy_collisions()

        self.assertTrue(enemy.dead)
        self.assertEqual(self.game.player.sword_charges, 0)
        self.assertEqual(self.game.defeated_enemies, 1)

    def test_boss_requires_multiple_charged_slashes(self):
        self.game.level = 3
        boss = self.game.make_enemy(3.0, 0, boss=True)
        self.assertEqual(boss.health, 4)
        self.game.player.sword_charges = boss.health

        for expected_health in (3, 2, 1):
            self.game.begin_slide()
            self.game.resolve_enemy_collisions()
            self.assertEqual(boss.health, expected_health)
            self.assertFalse(boss.dead)

        self.game.begin_slide()
        self.game.resolve_enemy_collisions()
        self.assertTrue(boss.dead)
        self.assertEqual(self.game.boss_bonus, 220)
        self.assertEqual(self.game.defeated_enemies, 1)

    def test_shield_absorbs_hazard_once(self):
        hazard = self.game.make_hazard(0.2, 0, "spikes")
        self.game.player.shield = 10

        self.game.resolve_hazards()

        self.assertEqual(self.game.state, "play")
        self.assertTrue(hazard.dead)
        self.assertTrue(hazard.checked)
        self.assertEqual(self.game.player.shield, 0)
        self.assertGreater(self.game.player.invulnerable, 0)

    def test_level_three_spawns_a_multi_hit_boss(self):
        self.game.collected_coins = 84

        self.game.update(0.04)

        self.assertEqual(self.game.level, 3)
        self.assertEqual(self.game.boss_spawned_level, 3)
        self.assertTrue(any(enemy.boss and enemy.health == 4 for enemy in self.game.enemies))

    def test_pause_freezes_simulation(self):
        start_x = self.game.player.x
        self.game.toggle_pause()
        self.game.update(0.04)
        self.assertEqual(self.game.player.x, start_x)

        self.game.toggle_pause()
        self.game.update(0.04)
        self.assertGreater(self.game.player.x, start_x)

    def test_best_score_is_updated_when_run_ends(self):
        self.game.player.x = 50

        self.game.end_game()

        self.assertEqual(self.game.score, 200)
        self.assertEqual(self.game.best_score, 200)
        self.assertTrue(self.game.new_record)
        self.assertEqual(self.game.state, "over")


if __name__ == "__main__":
    unittest.main()