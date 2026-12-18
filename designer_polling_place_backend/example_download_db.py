"""Download a snapshot of the backend SQLite database (requires database_admin).

Credentials and the backend URL are read from environment variables so that no
account details are stored in the repository:

    VOTELAYOUT_ADMIN_USER      username or email of an account with database_admin
    VOTELAYOUT_ADMIN_PASSWORD  that account's password
    VOTELAYOUT_API_BASE        backend base URL (default: http://localhost:8080)
    VOTELAYOUT_DB_OUT          output file (default: dev-download.sqlite)
"""
import json
import os
import sys
import urllib.request

username = os.environ.get("VOTELAYOUT_ADMIN_USER")
password = os.environ.get("VOTELAYOUT_ADMIN_PASSWORD")
base_url = os.environ.get("VOTELAYOUT_API_BASE", "http://localhost:8080")
out_path = os.environ.get("VOTELAYOUT_DB_OUT", "dev-download.sqlite")

if not username or not password:
    sys.exit("Set VOTELAYOUT_ADMIN_USER and VOTELAYOUT_ADMIN_PASSWORD first.")

# Login
login = urllib.request.Request(
    base_url + "/api/v0/auth/login",
    data=json.dumps({"credential": username, "password": password}).encode(),
    headers={"Content-Type": "application/json"},
)
# Get JWT token
with urllib.request.urlopen(login) as resp:
    token = json.load(resp)["token"]

# Hit the authenticated download endpoint.
download = urllib.request.Request(
    base_url + "/api/v0/database/download",
    headers={"Authorization": "Bearer " + token},
)
with urllib.request.urlopen(download) as resp:
    data = resp.read()

# Write data to new database.
with open(out_path, "wb") as f:
    f.write(data)

print("wrote", out_path)
