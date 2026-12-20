export const STATE_SCHEMA_VERSION=2;

export const cloudFeatures=Object.freeze({
  explicitMigration:true,
  postMigrationReads:true,
  postMigrationWrites:true,
  automaticMigration:false,
  preMigrationSync:false
});

export const userPaths=Object.freeze({
  root:uid=>`users/${uid}`,
  core:uid=>`users/${uid}/state/core`,
  cueCard:(uid,cardId)=>`users/${uid}/cueCards/${cardId}`,
  dailyProgress:(uid,dateKey)=>`users/${uid}/dailyProgress/${dateKey}`,
  practiceAttempt:(uid,attemptId)=>`users/${uid}/practiceHistory/${attemptId}`,
  writingEntry:(uid,entryId)=>`users/${uid}/writingHistory/${entryId}`,
  bookmark:(uid,bookmarkId)=>`users/${uid}/bookmarks/${bookmarkId}`,
  migration:(uid,migrationId)=>`users/${uid}/migrations/${migrationId}`
});

export const userCollections=Object.freeze({
  cueCards:uid=>`users/${uid}/cueCards`,
  dailyProgress:uid=>`users/${uid}/dailyProgress`,
  practiceHistory:uid=>`users/${uid}/practiceHistory`,
  writingHistory:uid=>`users/${uid}/writingHistory`,
  bookmarks:uid=>`users/${uid}/bookmarks`,
  migrations:uid=>`users/${uid}/migrations`
});

// This is documentation and validation metadata only. Defining it does not
// create documents or send data to Firestore.
export const dataModel=Object.freeze({
  user:{
    path:'users/{uid}',
    fields:['schemaVersion','createdAt','updatedAt']
  },
  core:{
    path:'users/{uid}/state/core',
    fields:['schemaVersion','examDate','targets','preferences','selectedCueCard','activeSupportTab','practiceCount','updatedAt']
  },
  cueCard:{
    path:'users/{uid}/cueCards/{cardId}',
    fields:['status','notes','favourite','bookmarked','supportState','lastTiming','updatedAt']
  },
  dailyProgress:{
    path:'users/{uid}/dailyProgress/{dateKey}',
    fields:['agendaTasks','plannerTasks','practiceCount','updatedAt']
  },
  practiceAttempt:{
    path:'users/{uid}/practiceHistory/{attemptId}',
    fields:['cardId','durationSeconds','completedAt','source','createdAt','updatedAt']
  },
  writingEntry:{
    path:'users/{uid}/writingHistory/{entryId}',
    fields:['taskType','prompt','response','evaluation','createdAt','updatedAt']
  },
  bookmark:{
    path:'users/{uid}/bookmarks/{bookmarkId}',
    fields:['type','targetId','createdAt','updatedAt']
  },
  migration:{
    path:'users/{uid}/migrations/{migrationId}',
    fields:['status','sourceSchemaVersion','targetSchemaVersion','startedAt','completedAt','checksum','documentsWritten','documentCounts','failedItems','applicationVersion','updatedAt']
  }
});

export function createCoreState(localState){
  return{
    schemaVersion:STATE_SCHEMA_VERSION,
    examDate:localState.examDate||null,
    targets:{...(localState.targets||{})},
    preferences:{theme:localState.theme||'light'},
    selectedCueCard:localState.selected||1
  };
}
