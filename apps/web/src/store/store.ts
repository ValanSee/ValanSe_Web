import { configureStore } from '@reduxjs/toolkit'
import authReducer from './slices/authSlice'
import memberReducer from './slices/memberSlice'
import { pushListener } from './pushListener'

export const store = configureStore({
  reducer: {
    auth: authReducer,
    member: memberReducer,
  },
  middleware: (getDefault) => getDefault().prepend(pushListener.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
