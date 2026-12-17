"""Upload one prepared daily file using the existing thesis OAuth credentials."""
import importlib.util
import json
import mimetypes
from pathlib import Path
import secrets
import sys

source = Path('D:/Workspace/Power-law/scripts/feishu_thesis_pdf.py')
spec = importlib.util.spec_from_file_location('thesis_feishu', source)
feishu = importlib.util.module_from_spec(spec)
spec.loader.exec_module(feishu)

try:
    file = Path(sys.argv[1])
    data = file.read_bytes()
    if not data or len(data) > 20 * 1024 * 1024:
        raise RuntimeError('日报为空或超过 20 MB')
    if not feishu.TOKEN_FILE.exists():
        raise RuntimeError('缺少毕设上传授权；请先运行毕设脚本的 --login 授权')
    token = feishu.user_token()
    root = feishu.call(feishu.API + '/drive/explorer/v2/root_folder/meta', token=token)['data']['token']
    boundary = '----Insight' + secrets.token_hex(16)
    chunks = []
    for key, value in [('file_name', file.name), ('parent_type', 'explorer'), ('parent_node', root), ('size', str(len(data)))]:
        chunks.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
    mime = mimetypes.guess_type(file.name)[0] or 'application/octet-stream'
    chunks.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="daily.html"\r\nContent-Type: {mime}\r\n\r\n'.encode())
    chunks.extend([data, f'\r\n--{boundary}--\r\n'.encode()])
    print('UPLOAD_STARTED', flush=True)
    result = feishu.call(feishu.API + '/drive/v1/files/upload_all', b''.join(chunks), token,
                          'multipart/form-data; boundary=' + boundary)
    file_token = result.get('data', {}).get('file_token')
    if not file_token:
        raise RuntimeError('飞书未返回文件标识')
    print(json.dumps({'fileToken': file_token}), flush=True)
except Exception as exc:
    print(str(exc), file=sys.stderr, flush=True)
    sys.exit(1)
