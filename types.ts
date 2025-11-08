
export enum PhotoTourState {
    IDLE = 'IDLE',
    ANALYZING = 'ANALYZING',
    FETCHING_HISTORY = 'FETCHING_HISTORY',
    GENERATING_AUDIO = 'GENERATING_AUDIO',
    RESULT = 'RESULT'
}

export enum CurrentView {
    DASHBOARD = 'DASHBOARD',
    PHOTO_TOUR = 'PHOTO_TOUR',
    CHATBOT = 'CHATBOT',
    IMAGE_GENERATOR = 'IMAGE_GENERATOR',
    IMAGE_EDITOR = 'IMAGE_EDITOR',
    VIDEO_GENERATOR = 'VIDEO_GENERATOR',
    LIVE_CHAT = 'LIVE_CHAT',
}

export enum VeoStatus {
    IDLE = 'IDLE',
    GENERATING = 'GENERATING',
    POLLING = 'POLLING',
    DONE = 'DONE',
}

export interface GroundingSource {
    uri: string;
    title: string;
}

export interface ChatMessage {
    role: 'user' | 'model';
    content: string;
}
