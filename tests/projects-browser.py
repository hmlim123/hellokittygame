"""Play all four village projects using the shared two-account phone fixture."""
import os
import runpy
from pathlib import Path

os.environ["KITTY_PROJECTS_ONLY"] = "1"
runpy.run_path(str(Path(__file__).with_name("accounts-browser.py")), run_name="__main__")
