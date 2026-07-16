import os
import time
from pymongo import MongoClient
from bson import ObjectId
from redis import Redis

MONGO_URI = os.getenv('MONGO_URI', 'mongodb://localhost:27017/ai-task-platform')
REDIS_URL = os.getenv('REDIS_URL', 'redis://localhost:6379')

mongo_client = MongoClient(MONGO_URI)
db = mongo_client.get_default_database()
redis_client = Redis.from_url(REDIS_URL, decode_responses=True)


def apply_operation(text: str, operation_type: str) -> str:
    if operation_type == 'uppercase':
        return text.upper()
    if operation_type == 'lowercase':
        return text.lower()
    if operation_type == 'reverse':
        return text[::-1]
    if operation_type == 'wordcount':
        return str(len(text.split()))
    raise ValueError(f'Unsupported operation: {operation_type}')


while True:
    raw_job = redis_client.lpop('tasks:queue')
    if not raw_job:
        time.sleep(1)
        continue

    try:
        task_id = ObjectId(raw_job)
    except Exception:
        continue

    task = db.tasks.find_one({'_id': task_id})
    if task is None:
        continue

    db.tasks.update_one({'_id': task_id}, {'$set': {'status': 'Running', 'updatedAt': time.time()}})

    try:
        result = apply_operation(task.get('inputText', ''), task.get('operationType', 'uppercase'))
        logs = [f"Processed using {task.get('operationType')}."]
        db.tasks.update_one(
            {'_id': task_id},
            {
                '$set': {
                    'status': 'Success',
                    'result': result,
                    'logs': logs,
                    'updatedAt': time.time(),
                },
                '$unset': {'errorReason': ''},
            },
        )
    except Exception as exc:
        db.tasks.update_one(
            {'_id': task_id},
            {
                '$set': {
                    'status': 'Failed',
                    'result': None,
                    'logs': [f'Worker error: {exc}'],
                    'errorReason': str(exc),
                    'updatedAt': time.time(),
                }
            },
        )
