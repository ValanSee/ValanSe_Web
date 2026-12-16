import { Share } from '@apps-in-toss/web-framework'

/**
 * 투표를 토스 공유 링크로 보낸다. 받는 사람은 토스 앱의 해당 투표로 바로 들어온다.
 * 앱인토스 정책상 공유는 intoss:// 딥링크만 허용.
 */
export async function sharePoll(voteId: number, title: string) {
  const link = await Share.createLink({
    path: `intoss://valanse/poll/${voteId}`,
  })
  await Share.sendMessage({ message: `너라면 뭐 골라? "${title}"\n${link}` })
}
