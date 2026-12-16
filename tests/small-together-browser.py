"""Exercise the new village and house activities with both private accounts."""
import os
import runpy
from pathlib import Path

os.environ["KITTY_SMALL_TOGETHER_ONLY"] = "1"
runpy.run_path(str(Path(__file__).with_name("accounts-browser.py")), run_name="__main__")
