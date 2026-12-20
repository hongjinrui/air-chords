"""Regenerate both sets of portable sheets from the bundled songs."""

import sys
from pathlib import Path


def main():
    root = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(root / "skills/air-chords-score/scripts"))
    from render_score import render
    from sheet import make_page
    from validate_score import DEFAULT_CONTRACT, load_json, playability, validate

    songs = root / "dist/songbook"
    out = root / "docs/songbook"
    out.mkdir(exist_ok=True)
    contract = load_json(DEFAULT_CONTRACT)
    for entry in load_json(songs / "index.json"):
        source = songs / entry["file"]
        data = load_json(source)
        errors = validate(data, contract)
        if errors:
            raise ValueError((source, errors))
        errors, warnings = playability(data, contract)
        if errors:
            raise ValueError((source, errors))
        for mode, suffix in [("gesture", ""), ("keyboard", "-keyboard")]:
            name = source.stem + suffix
            for ext, fn in [("md", render), ("html", make_page)]:
                (out / (name + "." + ext)).write_text(
                    fn(data, contract, mode), encoding="utf-8", newline="\n"
                )
        print(f"{source.name} OK · {len(data['bars'])} bars", *warnings)


if __name__ == "__main__":
    main()
