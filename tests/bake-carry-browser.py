"""Play the entire café order with two private visit accounts on phone viewports."""
import os
from pathlib import Path
from runpy import run_path

os.environ["KITTY_BAKE_ONLY"] = "1"
run_path(str(Path(__file__).with_name("accounts-browser.py")), run_name="__main__")
