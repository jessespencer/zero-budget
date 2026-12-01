-- The month overspent categories start resetting to $0 at rollover.
--
-- Ready to assign absorbs last month's overspending at rollover. Until now the
-- category also kept its negative balance, so covering it took the money a
-- second time, for one month. From this month on, the category restarts at $0.
--
-- Next month, not this one, so no figure already on screen moves: past and
-- current months keep computing exactly as they did. Existing installs have
-- covered earlier overspending under the old rule, and resetting those months
-- retroactively would shift money between their categories and Ready to assign.
--
-- OR IGNORE: the first run fixes the month for good.

INSERT OR IGNORE INTO app_settings (key, value)
VALUES (
  'overspend_reset_month',
  strftime('%Y-%m-01', 'now', 'localtime', 'start of month', '+1 month')
);
