"""Feed the local, administrator-only download view from the existing sync client."""
from pathlib import Path
from threading import Lock
import json
import os
import tempfile

def validate(pack):
    if not isinstance(pack, dict) or pack.get('version') != 1:
        raise ValueError('Nieznana wersja paczki')
    result = {'version': 1}
    seen = set()
    for group in ('tracks', 'other'):
        rows = pack.get(group)
        if not isinstance(rows, list) or len(rows) > 10000:
            raise ValueError('Niepoprawna kolejka')
        result[group] = []
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get('request_id'), str) or not row['request_id']:
                raise ValueError('Brak identyfikatora')
            if (row.get('request_type') == 'track_missing') != (group == 'tracks'):
                raise ValueError('Błędna grupa')
            if row['request_id'] in seen:
                continue
            seen.add(row['request_id'])
            result[group].append({k: row[k] for k in ('request_id','request_type','created_at','subject','details','track_key','concert_id','anime_title','song_title','artist') if isinstance(row.get(k),str)})
    return result

class RequestQueue:
    def __init__(self, path, sync_call):
        self.path = Path(path)
        self.call = sync_call
        self.lock = Lock()
        self.latest = None

    def _save(self, response):
        pack = validate(response['requests'])
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile('w', encoding='utf8', dir=self.path.parent, delete=False) as f:
            tmp = Path(f.name)
            try:
                json.dump(pack,f,ensure_ascii=False)
                f.flush()
                os.fsync(f.fileno())
            except Exception:
                f.close()
                tmp.unlink(missing_ok=True)
                raise
        try:
            os.replace(tmp,self.path)
        finally:
            tmp.unlink(missing_ok=True)
        self.latest = pack
        return {'requests':pack,'stale':False}

    def accept_sync(self, response):
        with self.lock:
            if response.get('requests') is not None:
                return self._save(response)
            return self._offline()

    def _offline(self):
        try:
            pack = self.latest or validate(json.loads(self.path.read_text(encoding='utf8')))
        except (ValueError,TypeError,OSError):
            pack = None
        return {'requests':pack,'stale':True}

    def read(self, refresh=False):
        with self.lock:
            if self.latest is not None and not refresh:
                return {'requests':self.latest,'stale':False}
            try:
                return self._save(self.call({'action':'sync_requests'}))
            except Exception:
                result=self._offline()
                self.latest=None
                return result
