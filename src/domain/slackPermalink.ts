const SLACK_HOST = 'slack.com'

export const isSlackPermalink = (value: string): boolean => {
  if (!URL.canParse(value)) return false
  const { protocol, hostname } = new URL(value)
  return protocol === 'https:' && (hostname === SLACK_HOST || hostname.endsWith(`.${SLACK_HOST}`))
}
