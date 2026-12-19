'''
Load the Gmail credentials from the environment or a .env file,
so the password never has to be typed on the command line or committed.

Environment variables win over the .env file:
    SANTA_GMAIL           the Gmail address that sends the draws
    SANTA_GMAIL_PASSWORD  its password (use a Gmail app password)
'''
import os
from os import path

EMAIL_KEY = "SANTA_GMAIL"
PASSWORD_KEY = "SANTA_GMAIL_PASSWORD"
DEFAULT_ENV_FILE = path.join(path.dirname(path.dirname(path.abspath(__file__))), ".env")


def read_env_file(env_file):
    '''Parse KEY=VALUE lines. Blank lines and # comments are ignored,
    an optional leading "export " is dropped, and matching quotes are stripped.'''
    values = {}
    if not env_file or not path.isfile(env_file):
        return values
    with open(env_file, encoding="utf-8") as f:
        for raw in f:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            if line.startswith("export "):
                line = line[len("export "):]
            key, value = line.split("=", 1)
            key, value = key.strip(), value.strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
                value = value[1:-1]
            values[key] = value
    return values


def load_credentials(env_file=DEFAULT_ENV_FILE, environ=None):
    '''Return (email, password); either is "" when not set anywhere.'''
    environ = os.environ if environ is None else environ
    file_values = read_env_file(env_file)
    email = environ.get(EMAIL_KEY) or file_values.get(EMAIL_KEY, "")
    password = environ.get(PASSWORD_KEY) or file_values.get(PASSWORD_KEY, "")
    return email, password
