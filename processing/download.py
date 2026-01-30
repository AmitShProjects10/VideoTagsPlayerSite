#!/usr/bin/env python3
"""
Video download script using pytubefix.
Usage: python download.py <url> <storage_path> <video_id> <format_type> [video_itag] [audio_itag]

format_type: 'video' (HD with ffmpeg), 'audio' (mp3), 'progressive' (video+audio no ffmpeg)
"""

import sys
import json
import os
import subprocess
import shutil
import threading
import time
from pytubefix import YouTube


def has_ffmpeg():
    return shutil.which("ffmpeg") is not None


# Progress tracking
current_step = ""
total_steps = 1

def emit_progress(percent: float, step: str = None):
    """Emit progress as JSON to stdout for the backend to parse."""
    global current_step
    if step:
        current_step = step
    progress_data = {
        "type": "progress",
        "percent": min(100, max(0, percent)),
        "step": current_step
    }
    print(json.dumps(progress_data), flush=True)


def on_progress(stream, chunk, bytes_remaining):
    """Callback for pytubefix download progress."""
    total_size = stream.filesize
    bytes_downloaded = total_size - bytes_remaining
    percent = (bytes_downloaded / total_size) * 100
    emit_progress(percent, current_step)


def run_with_simulated_progress(command, step_name, duration_estimate=120):
    """Run a command with simulated progress updates."""
    global current_step
    current_step = step_name

    progress = [0]  # Use list to allow modification in thread
    stop_flag = [False]

    def update_progress():
        """Gradually increment progress while command runs."""
        increment = 2  # Increment by 2% each update
        interval = duration_estimate / (90 / increment)  # Reach ~90% by estimated duration

        while not stop_flag[0] and progress[0] < 90:
            time.sleep(interval)
            if not stop_flag[0]:
                progress[0] = min(90, progress[0] + increment)
                emit_progress(progress[0], current_step)

    # Start progress thread
    thread = threading.Thread(target=update_progress, daemon=True)
    thread.start()

    try:
        # Run the command
        result = subprocess.run(command, check=True, capture_output=True)
        stop_flag[0] = True
        emit_progress(100, current_step)
        return result
    except Exception as e:
        stop_flag[0] = True
        raise e


def download_video(url: str, storage_path: str, video_id: str, format_type: str, video_itag: int = None, audio_itag: int = None) -> dict:
    """Download video in specified format."""
    global current_step

    yt = YouTube(url, on_progress_callback=on_progress)

    if format_type == "audio":
        # Download audio only
        if audio_itag:
            stream = yt.streams.get_by_itag(audio_itag)
        else:
            stream = yt.streams.get_audio_only()

        if not stream:
            raise Exception("Audio stream not found")

        current_step = "Downloading audio"
        emit_progress(0, current_step)

        temp_filename = f"{video_id}_temp.m4a"
        stream.download(output_path=storage_path, filename=temp_filename)
        temp_file = os.path.join(storage_path, temp_filename)

        # Convert to mp3 if ffmpeg available
        if has_ffmpeg():
            filename = f"{video_id}.mp3"
            final_file = os.path.join(storage_path, filename)

            # Use simulated progress for MP3 conversion
            run_with_simulated_progress([
                "ffmpeg", "-y", "-i", temp_file,
                "-vn", "-acodec", "libmp3lame", "-q:a", "2",
                final_file
            ], "Converting to MP3", duration_estimate=30)

            os.remove(temp_file)
        else:
            filename = f"{video_id}.m4a"
            final_file = os.path.join(storage_path, filename)
            os.rename(temp_file, final_file)

        resolution = stream.abr or "audio"

    elif format_type == "video" and has_ffmpeg():
        # Download HD video + audio, merge with ffmpeg
        if video_itag:
            video_stream = yt.streams.get_by_itag(video_itag)
        else:
            video_stream = yt.streams.filter(adaptive=True, only_video=True, file_extension="mp4").order_by("resolution").desc().first()

        if audio_itag:
            audio_stream = yt.streams.get_by_itag(audio_itag)
        else:
            audio_stream = yt.streams.get_audio_only()

        if not video_stream or not audio_stream:
            raise Exception("Video or audio stream not found")

        video_path = os.path.join(storage_path, f"{video_id}_video.mp4")
        audio_path = os.path.join(storage_path, f"{video_id}_audio.m4a")
        filename = f"{video_id}.mp4"
        final_file = os.path.join(storage_path, filename)

        current_step = "Downloading video"
        emit_progress(0, current_step)
        video_stream.download(output_path=storage_path, filename=f"{video_id}_video.mp4")

        current_step = "Downloading audio"
        emit_progress(0, current_step)
        audio_stream.download(output_path=storage_path, filename=f"{video_id}_audio.m4a")

        # Check if video needs transcoding (VP9/AV1 -> H.264 for Safari compatibility)
        probe_result = subprocess.run(
            ["ffprobe", "-v", "error", "-select_streams", "v:0",
             "-show_entries", "stream=codec_name", "-of", "csv=p=0", video_path],
            capture_output=True, text=True
        )
        video_codec = probe_result.stdout.strip()
        needs_transcode = video_codec not in ["h264", "avc1"]

        if needs_transcode:
            # Transcoding takes time, use simulated progress
            run_with_simulated_progress([
                "ffmpeg", "-y",
                "-i", video_path,
                "-i", audio_path,
                "-c:v", "libx264", "-preset", "fast", "-crf", "22",
                "-c:a", "aac",
                "-movflags", "+faststart",
                final_file
            ], "Converting to H.264 (for compatibility)", duration_estimate=120)
        else:
            # Merging is fast, just show progress
            current_step = "Merging video and audio"
            emit_progress(0, current_step)
            subprocess.run([
                "ffmpeg", "-y",
                "-i", video_path,
                "-i", audio_path,
                "-c:v", "copy",
                "-c:a", "aac",
                "-movflags", "+faststart",
                final_file
            ], check=True, capture_output=True)
            emit_progress(100, current_step)

        os.remove(video_path)
        os.remove(audio_path)
        resolution = video_stream.resolution

    else:
        # Progressive stream (no ffmpeg needed)
        if video_itag:
            stream = yt.streams.get_by_itag(video_itag)
        else:
            stream = yt.streams.get_highest_resolution()
            if not stream:
                stream = yt.streams.filter(progressive=True).order_by("resolution").desc().first()

        if not stream:
            raise Exception("No stream found")

        current_step = "Downloading"
        emit_progress(0, current_step)

        filename = f"{video_id}.mp4"
        stream.download(output_path=storage_path, filename=filename)
        resolution = stream.resolution

    final_path = os.path.join(storage_path, filename)
    if not os.path.exists(final_path):
        raise Exception(f"File not found: {final_path}")

    return {
        "title": yt.title,
        "duration": yt.length,
        "thumbnail_url": yt.thumbnail_url,
        "file_path": filename,
        "resolution": resolution,
        "format_type": format_type,
        "status": "success",
    }


def main():
    if len(sys.argv) < 5:
        print(json.dumps({"status": "error", "message": "Usage: download.py <url> <storage_path> <video_id> <format_type> [video_itag] [audio_itag]"}))
        sys.exit(1)

    url = sys.argv[1]
    storage_path = sys.argv[2]
    video_id = sys.argv[3]
    format_type = sys.argv[4]
    video_itag = int(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5] else None
    audio_itag = int(sys.argv[6]) if len(sys.argv) > 6 and sys.argv[6] else None

    os.makedirs(storage_path, exist_ok=True)

    try:
        result = download_video(url, storage_path, video_id, format_type, video_itag, audio_itag)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"status": "error", "message": str(e)}), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
