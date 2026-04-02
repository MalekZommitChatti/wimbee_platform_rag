import google.generativeai as genai
import os
from dotenv import load_dotenv

# Load original backend env
load_dotenv(os.path.join(os.getcwd(), ".env"))

api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
if not api_key:
    print("Error: No API key found.")
    exit(1)

genai.configure(api_key=api_key)

print(f"--- Available Models for key {api_key[:5]}...{api_key[-5:]} ---")
for m in genai.list_models():
    print(f"- {m.name} (Methods: {m.supported_generation_methods})")
