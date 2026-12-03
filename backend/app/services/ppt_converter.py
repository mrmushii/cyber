import shutil
import subprocess
from pathlib import Path


def convert_ppt_to_pdf(input_path: Path, output_dir: Path) -> Path | None:
    """Convert PPT/PPTX to PDF via headless LibreOffice. Returns PDF path or None if unavailable."""
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        return None
    output_dir.mkdir(parents=True, exist_ok=True)
    result = subprocess.run(
        [soffice, "--headless", "--convert-to", "pdf", "--outdir", str(output_dir), str(input_path)],
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    if result.returncode != 0:
        return None
    pdf_path = output_dir / f"{input_path.stem}.pdf"
    return pdf_path if pdf_path.exists() else None

