curl --location --request POST 'http://localhost:11434/api/generate' \
  --header 'Content-Type: application/json' \
  --data-raw '{
    "model": "qwen3:8b",
    "prompt": "你是谁?",
    "stream": false
}'