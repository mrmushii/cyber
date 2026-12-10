"""Normalise pasted video links so instructors can paste whatever YouTube shows them."""
import re
from urllib.parse import parse_qs, urlparse

_YT_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
_YT_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}


def normalize_video_url(raw: str) -> str:
    """Return an https URL safe to embed. YouTube watch, short, youtu.be and shorts links become
    https://www.youtube.com/embed/<id>; any other https link is kept as given.
    Raises ValueError for anything that is not https."""
    url = raw.strip()
    parsed = urlparse(url)
    if parsed.scheme != "https" or not parsed.netloc:
        raise ValueError("Video links must start with https://")
    host = (parsed.hostname or "").lower()
    video_id = None
    if host == "youtu.be":
        video_id = parsed.path.lstrip("/").split("/")[0]
    elif host in _YT_HOSTS:
        parts = [p for p in parsed.path.split("/") if p]
        if parsed.path == "/watch":
            video_id = (parse_qs(parsed.query).get("v") or [""])[0]
        elif len(parts) >= 2 and parts[0] in ("embed", "shorts", "live", "v"):
            video_id = parts[1]
    elif host == "www.youtube-nocookie.com":
        return url
    if video_id is not None:
        if not _YT_ID.match(video_id):
            raise ValueError("That doesn't look like a valid YouTube link")
        return f"https://www.youtube.com/embed/{video_id}"
    return url
