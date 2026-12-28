"""Gives one finished episode its running number: downloads episodes-RUN, writes the folder renum/ and the name "NNN Title" to GITHUB_OUTPUT.

python download/renum.py NUMBER RUN
"""
import os, re, shutil, subprocess, sys

REPO = os.environ["GITHUB_REPOSITORY"]
num, run = int(sys.argv[1]), sys.argv[2]
subprocess.run(["gh", "run", "download", run, "-n", f"episodes-{run}", "-D", "in", "-R", REPO], check=True)
eps = sorted(d for d in os.listdir("in") if os.path.isdir(os.path.join("in", d)))
src = os.path.join("in", eps[0]) if eps else "in"
title = ""
if os.path.exists(os.path.join(src, "upload.txt")):
    title = open(os.path.join(src, "upload.txt"), encoding="utf-8").readline().strip()
safe = re.sub(r"\s+", " ", re.sub(r'[:"<>|*?\\/\r\n]', "", title.replace(":", " -"))).strip()[:90]
name = f"{num:02d} {safe or (eps[0] if eps else run)}"
shutil.move(src, "renum")
open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a").write(f"name={name}\n")
print(name)
