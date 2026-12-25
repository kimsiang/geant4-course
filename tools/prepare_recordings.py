"""Build silent, pausable previews from the course's original GIF recordings with FFmpeg."""
from pathlib import Path
import subprocess

MEDIA = Path(__file__).resolve().parent.parent / "media"


def encode(source, destination, options):
    # Only replace a working preview after a successful encode.
    temp = destination.with_suffix(".tmp" + destination.suffix)
    try:
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", source, "-an", *options, temp],
            check=True,
        )
        temp.replace(destination)
    finally:
        temp.unlink(missing_ok=True)


def prepare(gifs, destination=MEDIA):
    clips = destination / "clips"
    (destination / "stills").mkdir(exist_ok=True)
    clips.mkdir(exist_ok=True)
    for gif in gifs:
        if gif.name.startswith("evd-"):
            # Match the final hold and the statistics printed beside the recording.
            encode(gif, destination / "stills" / (gif.stem + ".webp"),
                   ["-ss", "5.7", "-frames:v", "1", "-c:v", "libwebp", "-quality", "82"])
            # The recorded 640 x 361 display needs an even height for 4:2:0 playback.
            filters = "pad=iw:ceil(ih/2)*2"
        elif gif.name.startswith("week"):
            # Preserve the final hold in each variable-duration GIF, within 25 ms.
            filters = "fps=20,scale=544:680:flags=lanczos"
        else:
            continue
        encode(gif, clips / (gif.stem + ".mp4"), [
            "-vf", filters, "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-preset", "slow", "-crf", "24", "-threads", "2", "-movflags", "+faststart",
        ])


if __name__ == "__main__":
    prepare(sorted(MEDIA.glob("*.gif")))
