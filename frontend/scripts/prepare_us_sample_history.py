import argparse
import base64
import glob
import json
import re
import uuid

import pandas as pd


REGISTRATION_SHEET = '\u7f8e\u533a\u5bc4\u6837\u767b\u8bb0\u8868'
NAMESPACE = uuid.UUID('8d4349b9-5472-4d3a-971f-4c31d55dbcd7')


def text(value):
    return '' if pd.isna(value) else str(value).strip()


def username(value):
    result = text(value).lstrip('@').lower()
    return result if re.fullmatch(r'[a-z0-9._]+', result) else ''


def date(value):
    parsed = pd.to_datetime(value, errors='coerce')
    return '' if pd.isna(parsed) else parsed.strftime('%Y-%m-%d')


def number(value):
    parsed = pd.to_numeric(value, errors='coerce')
    return None if pd.isna(parsed) else float(parsed)


def load_records():
    paths = glob.glob(r'C:\Users\Administrator\Downloads\*.xlsx')
    workbook_path = next(
        path
        for path in paths
        if REGISTRATION_SHEET in pd.ExcelFile(path).sheet_names
    )
    data = pd.read_excel(workbook_path, sheet_name=REGISTRATION_SHEET)
    records = []

    for row_index, row in data.iterrows():
        account = username(row.iloc[3])
        if not account or '\u91cd\u590d' in text(row.iloc[4]):
            continue

        store = text(row.iloc[2]).upper()
        if store not in {'CRDC', 'FINE', 'NORA'}:
            continue

        registered_at = date(row.iloc[0])
        if not registered_at:
            continue

        received_state = text(row.iloc[11])
        video_state = text(row.iloc[14])
        if '\u53d6\u6d88' in received_state or '\u53d6\u6d88' in video_state:
            stage = 'cancelled'
        elif '\u4e22\u4ef6' in received_state:
            stage = 'delivery_issue'
        elif '\u5df2\u53d1\u5e03' in video_state or '\u76f4\u64ad' in video_state:
            stage = 'video_published'
        elif '\u5df2\u6536\u5230\u6837\u54c1' in received_state:
            stage = 'received'
        else:
            stage = 'registered'

        received_at = date(row.iloc[12]) if stage in {'received', 'video_published'} else None
        video_at = date(row.iloc[15]) if stage == 'video_published' else None
        video_count = number(row.iloc[16])
        progress = text(row.iloc[13])
        record_id = str(uuid.uuid5(NAMESPACE, f'us-sample-history-{row_index}'))

        records.append({
            'id': record_id,
            'username': account,
            'store': store,
            'product': text(row.iloc[9]) or '\u5386\u53f2\u5bc4\u6837\uff08\u5f85\u8865\u5145\uff09',
            'contactBdName': text(row.iloc[1]) or '\u5386\u53f2\u5bf9\u63a5\u4eba',
            'registeredAt': registered_at,
            'receivedAt': received_at,
            'videoPublishedAt': video_at,
            'videoCount': int(video_count) if video_count is not None and video_count >= 0 else None,
            'workflowStage': stage,
            'notes': '\u5386\u53f2\u5bc4\u6837\u5bfc\u5165' + (f'\uff1b\u62cd\u6444\u8fdb\u5c55\uff1a{progress}' if progress else ''),
            'eventDate': video_at or received_at or registered_at,
            'eventType': 'video_published' if stage == 'video_published' else 'received' if stage == 'received' else 'delivery_issue' if stage == 'delivery_issue' else 'cancelled' if stage == 'cancelled' else 'registered',
        })

    return records


parser = argparse.ArgumentParser()
parser.add_argument('--offset', type=int, default=0)
parser.add_argument('--limit', type=int, default=50)
arguments = parser.parse_args()

records = load_records()
subset = records[arguments.offset:arguments.offset + arguments.limit]
payload = base64.b64encode(
    json.dumps(subset, ensure_ascii=False, separators=(',', ':')).encode()
).decode()
print(json.dumps({'total': len(records), 'offset': arguments.offset, 'count': len(subset)}))
print(payload)
