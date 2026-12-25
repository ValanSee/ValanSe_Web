export type MyVoteHistoryOption = {
  content: string
  imageUrl?: string | null
}

export type MyVoteHistoryItem = {
  voteId: number
  title: string
  content: string | null
  category: string
  totalVoteCount: number
  createdAt: string
  options: MyVoteHistoryOption[]
  /** 작성자 닉네임. 투표한 목록에만 온다 */
  creatorNickname?: string | null
}
