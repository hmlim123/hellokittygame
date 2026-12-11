"""Play a full café menu visit with two independent logins."""
import os
import runpy
from pathlib import Path

os.environ["KITTY_CAFE_MENU_ONLY"] = "1"
runpy.run_path(str(Path(__file__).with_name("accounts-browser.py")), run_name="__main__")
