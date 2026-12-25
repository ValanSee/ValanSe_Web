import { createListenerMiddleware } from '@reduxjs/toolkit'

/**
 * logout 액션 리스너를 붙이는 자리. store 는 api 계층(instance/setup)에서도 참조되므로
 * 여기서는 api 를 import 하지 않고, PushRegistrar 가 마운트될 때 startListening 으로 등록한다.
 */
export const pushListener = createListenerMiddleware()
