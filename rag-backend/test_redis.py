import redis
import json
import os
import sys

# Try to connect to Redis using the default URL
redis_url = os.getenv("REDIS_URL", "redis://localhost:6379/0")
print(f"Connecting to Redis at: {redis_url}")

try:
    r = redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2)
    r.ping()
    print("SUCCESS: Redis is running!")
    
    # Check memory for the user in the logs
    user_id = "hr@wimbee.com"
    key = f"chat:memory:{user_id}"
    raw_messages = r.lrange(key, 0, -1)
    
    print(f"\n--- Content of Redis for {user_id} ---")
    if not raw_messages:
        print("Memory is empty.")
    for i, msg in enumerate(reversed(raw_messages)):
        data = json.loads(msg)
        print(f"{i+1}. [{data['role'].upper()}]: {data['content'][:50]}...")
    print("---------------------------------------")

except Exception as e:
    print(f"FAILED: Error: {e}")
