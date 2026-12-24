"""Download or open the official FMA metadata archive and extract two CSVs."""
import argparse
import hashlib
import shutil
import tempfile
import urllib.request
from pathlib import Path
from zipfile import ZipFile

URL = "https://os.unil.cloud.switch.ch/fma/fma_metadata.zip"
SHA1 = "f0df49ffe5f2a6008d7dc83c6915b31835dfe733"
DATA_DIR = Path(__file__).resolve().parent / "data"
FILES = ("tracks.csv", "features.csv")


def extract(archive, staging):
    with archive.open("rb") as source:
        digest = hashlib.file_digest(source, "sha1").hexdigest()
    if digest != SHA1:
        raise SystemExit(f"FMA metadata archive checksum mismatch: {digest} (expected {SHA1})")
    with ZipFile(archive) as zipped:
        for name in FILES:
            with zipped.open(f"fma_metadata/{name}") as source, (staging / name).open("wb") as output:
                shutil.copyfileobj(source, output)
    destination = DATA_DIR / "fma_metadata"
    destination.mkdir(exist_ok=True)
    for name in FILES:
        (staging / name).replace(destination / name)
    print(f"Extracted tracks.csv and features.csv to {destination}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="Use a local copy of fma_metadata.zip")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=DATA_DIR) as temp:
        staging = Path(temp)
        archive = args.archive
        if archive is None:
            print(f"Downloading {URL}", flush=True)
            archive = staging / "fma_metadata.zip"
            with urllib.request.urlopen(URL, timeout=60) as source, archive.open("wb") as output:
                shutil.copyfileobj(source, output)
        extract(archive, staging)


if __name__ == "__main__":
    main()
