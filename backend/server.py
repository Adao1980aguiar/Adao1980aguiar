from fastapi import FastAPI, APIRouter, HTTPException, Depends, Response
from fastapi.security import HTTPBearer
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime
import firebase_admin
from firebase_admin import credentials, auth

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Initialize Firebase Admin
if not firebase_admin._apps:
    # Load Firebase credentials from environment variables for security
    firebase_config = {
        "type": "service_account",
        "project_id": os.getenv("FIREBASE_PROJECT_ID", "your-project-id"),
        "private_key_id": os.getenv("FIREBASE_PRIVATE_KEY_ID", ""),
        "private_key": os.getenv("FIREBASE_PRIVATE_KEY", "").replace('\\n', '\n'),
        "client_email": os.getenv("FIREBASE_CLIENT_EMAIL", ""),
        "client_id": os.getenv("FIREBASE_CLIENT_ID", ""),
        "auth_uri": "https://accounts.google.com/o/oauth2/auth",
        "token_uri": "https://oauth2.googleapis.com/token",
        "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
        "client_x509_cert_url": f"https://www.googleapis.com/robot/v1/metadata/x509/{os.getenv('FIREBASE_CLIENT_EMAIL', '').replace('@', '%40')}",
        "universe_domain": "googleapis.com"
    }
    
    # Only initialize if we have the required credentials
    if firebase_config["project_id"] != "your-project-id" and firebase_config["private_key"]:
        cred = credentials.Certificate(firebase_config)
        firebase_admin.initialize_app(cred)
        logging.info("Firebase Admin initialized with environment variables")
    else:
        logging.warning("Firebase credentials not found in environment variables. Please set FIREBASE_PROJECT_ID, FIREBASE_PRIVATE_KEY, etc.")

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI(title="Pontual API", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Models
class AlarmCreate(BaseModel):
    title: str
    time: str  # Format: "HH:MM"
    days: List[str]  # ['monday', 'tuesday', etc.]
    soundName: str = "default"
    isActive: bool = True

class AlarmUpdate(BaseModel):
    title: Optional[str] = None
    time: Optional[str] = None
    days: Optional[List[str]] = None
    soundName: Optional[str] = None
    isActive: Optional[bool] = None

class Alarm(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    userId: str
    title: str
    time: str
    days: List[str]
    soundName: str = "default"
    isActive: bool = True
    createdAt: datetime = Field(default_factory=datetime.utcnow)
    updatedAt: datetime = Field(default_factory=datetime.utcnow)

# Authentication dependency
async def get_current_user(token: str = Depends(security)):
    try:
        decoded_token = auth.verify_id_token(token.credentials)
        return decoded_token
    except Exception as e:
        # Attach an opaque request id to help correlate client/server logs
        request_id = str(uuid.uuid4())
        logging.warning(f"Auth failure {request_id}: {e}")
        raise HTTPException(
            status_code=401,
            detail=f"Invalid authentication credentials (request-id: {request_id})"
        )

# Routes
@api_router.get("/")
async def root():
    return {"message": "Pontual API - Alarm App Backend"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}

# Alarm endpoints
@api_router.post("/alarms", response_model=Alarm)
async def create_alarm(
    alarm_data: AlarmCreate,
    current_user: dict = Depends(get_current_user)
):
    alarm_dict = alarm_data.dict()
    alarm_dict["userId"] = current_user["uid"]
    alarm = Alarm(**alarm_dict)
    
    result = await db.alarms.insert_one(alarm.dict())
    if result.inserted_id:
        return alarm
    else:
        raise HTTPException(status_code=500, detail="Failed to create alarm")

@api_router.get("/alarms", response_model=List[Alarm])
async def get_user_alarms(current_user: dict = Depends(get_current_user)):
    alarms = await db.alarms.find({"userId": current_user["uid"]}).to_list(1000)
    return [Alarm(**alarm) for alarm in alarms]

@api_router.get("/alarms/{alarm_id}", response_model=Alarm)
async def get_alarm(
    alarm_id: str,
    current_user: dict = Depends(get_current_user)
):
    alarm = await db.alarms.find_one({
        "id": alarm_id,
        "userId": current_user["uid"]
    })
    if not alarm:
        raise HTTPException(status_code=404, detail="Alarm not found")
    return Alarm(**alarm)

@api_router.put("/alarms/{alarm_id}", response_model=Alarm)
async def update_alarm(
    alarm_id: str,
    alarm_update: AlarmUpdate,
    current_user: dict = Depends(get_current_user)
):
    update_data = {k: v for k, v in alarm_update.dict().items() if v is not None}
    update_data["updatedAt"] = datetime.utcnow()
    
    result = await db.alarms.update_one(
        {"id": alarm_id, "userId": current_user["uid"]},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Alarm not found")
    
    updated_alarm = await db.alarms.find_one({
        "id": alarm_id,
        "userId": current_user["uid"]
    })
    return Alarm(**updated_alarm)

@api_router.delete("/alarms/{alarm_id}")
async def delete_alarm(
    alarm_id: str,
    current_user: dict = Depends(get_current_user)
):
    result = await db.alarms.delete_one({
        "id": alarm_id,
        "userId": current_user["uid"]
    })
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Alarm not found")
    
    return {"message": "Alarm deleted successfully"}

@api_router.patch("/alarms/{alarm_id}/toggle")
async def toggle_alarm(
    alarm_id: str,
    current_user: dict = Depends(get_current_user)
):
    alarm = await db.alarms.find_one({
        "id": alarm_id,
        "userId": current_user["uid"]
    })
    
    if not alarm:
        raise HTTPException(status_code=404, detail="Alarm not found")
    
    new_status = not alarm["isActive"]
    await db.alarms.update_one(
        {"id": alarm_id, "userId": current_user["uid"]},
        {"$set": {"isActive": new_status, "updatedAt": datetime.utcnow()}}
    )
    
    return {"message": f"Alarm {'activated' if new_status else 'deactivated'}"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()