import os
import base64
from cryptography.fernet import Fernet
from typing import Optional

_fernet: Optional[Fernet] = None
_key_file_path = ".encryption_key"

def _generate_key() -> bytes:
    return Fernet.generate_key()

def _load_or_create_key() -> bytes:
    if os.path.exists(_key_file_path):
        with open(_key_file_path, 'rb') as f:
            key = f.read()
            if key:
                return key
    
    key = _generate_key()
    with open(_key_file_path, 'wb') as f:
        f.write(key)
    return key

def get_fernet() -> Fernet:
    global _fernet
    if _fernet is None:
        key = _load_or_create_key()
        _fernet = Fernet(key)
    return _fernet

def encrypt_password(password: str) -> str:
    if not password:
        return ""
    fernet = get_fernet()
    encrypted = fernet.encrypt(password.encode('utf-8'))
    return base64.urlsafe_b64encode(encrypted).decode('utf-8')

def decrypt_password(encrypted_password: str) -> str:
    if not encrypted_password:
        return ""
    try:
        fernet = get_fernet()
        encrypted_bytes = base64.urlsafe_b64decode(encrypted_password.encode('utf-8'))
        decrypted = fernet.decrypt(encrypted_bytes)
        return decrypted.decode('utf-8')
    except Exception:
        return encrypted_password

def is_encrypted(value: str) -> bool:
    if not value:
        return False
    try:
        decoded = base64.urlsafe_b64decode(value.encode('utf-8'))
        fernet = get_fernet()
        fernet.decrypt(decoded)
        return True
    except Exception:
        return False
