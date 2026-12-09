"""Run the festival, garden picnic and delivery with the two-account fixture."""
import os
import runpy
from pathlib import Path

os.environ["KITTY_FESTIVAL_ONLY"] = "1"
runpy.run_path(str(Path(__file__).with_name("accounts-browser.py")), run_name="__main__")
