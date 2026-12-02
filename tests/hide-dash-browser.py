"""Reuse the private-visit login fixture for an isolated Hide & Dash round."""
import os
from pathlib import Path
from runpy import run_path

os.environ["KITTY_HIDE_DASH_ONLY"] = "1"
run_path(str(Path(__file__).with_name("accounts-browser.py")), run_name="__main__")
