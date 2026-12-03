"""Play After Dark and the keepsake puzzle with two private visit accounts."""
import os
from pathlib import Path
from runpy import run_path

os.environ["KITTY_DETAIL_ONLY"] = "1"
run_path(str(Path(__file__).with_name("accounts-browser.py")), run_name="__main__")
