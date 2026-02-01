# Threat Detection System (Flask)

Basic scaffold for the **Threat Detection System** project.

## Tech Stack
- Backend: Python, Flask
- Other: Requests, python-dotenv

## Project Structure (planned)
- `backend/app.py` – Flask API entrypoint
- `backend/requirements.txt` – Python dependencies

## How to Run (Backend)
1. Open terminal and go to project folder:
   ```bash
   cd "D:\cur\Project student\threat-detection-system\backend"
   ```
2. (Recommended) Create and activate a virtual environment.
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the server:
   ```bash
   python app.py
   ```

## How to View / Test
- Open browser and check health:
  - `http://localhost:5000/health`
- Test basic threat check API (use Postman / Thunder Client):
  - URL: `http://localhost:5000/api/threat-check`
  - Method: `POST`
  - Body (JSON):
    ```json
    {
      "url": "https://example.com"
    }
    ```

## Current Basic Features
- `/health` – simple status check
- `/api/threat-check` – dummy threat analysis for a URL (returns risk score & level)

## Next Features (Later)
- Real URL threat scan API
- File scan simulation endpoint
- Threat score calculation with more rules
- Logs/history endpoints

