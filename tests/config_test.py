import sys
from os import path
sys.path.append(path.dirname(path.dirname(path.abspath(__file__))))

from lib.config import load_credentials, read_env_file


def write(tmp_path, text):
    p = tmp_path / ".env"
    p.write_text(text)
    return str(p)


def test_reads_env_file(tmp_path):
    f = write(tmp_path, "# comment\n\nSANTA_GMAIL=a@gmail.com\nexport SANTA_GMAIL_PASSWORD='p=w d'\n")
    assert load_credentials(f, environ={}) == ("a@gmail.com", "p=w d")


def test_environment_wins_over_file(tmp_path):
    f = write(tmp_path, "SANTA_GMAIL=file@gmail.com\nSANTA_GMAIL_PASSWORD=filepw\n")
    env = {"SANTA_GMAIL": "env@gmail.com", "SANTA_GMAIL_PASSWORD": "envpw"}
    assert load_credentials(f, environ=env) == ("env@gmail.com", "envpw")


def test_missing_file_and_env_give_empty(tmp_path):
    assert load_credentials(str(tmp_path / "nope.env"), environ={}) == ("", "")
    assert read_env_file(None) == {}


def test_ignores_malformed_lines(tmp_path):
    f = write(tmp_path, "not a pair\nSANTA_GMAIL = \"x@gmail.com\"\n")
    assert read_env_file(f) == {"SANTA_GMAIL": "x@gmail.com"}
