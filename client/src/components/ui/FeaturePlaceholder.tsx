import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { PluginDescriptionKey, PluginTitleKey } from '../../app/plugins/types'

interface FeaturePlaceholderProps {
  titleKey: PluginTitleKey
  descriptionKey: PluginDescriptionKey
}

export default function FeaturePlaceholder({
  titleKey,
  descriptionKey,
}: FeaturePlaceholderProps) {
  const { t } = useTranslation()

  return (
    <main className="os-feature-placeholder">
      <section className="os-feature-placeholder__card" aria-labelledby="feature-title">
        <span className="os-feature-placeholder__mark" aria-hidden="true">
          D
        </span>
        <p className="os-feature-placeholder__eyebrow">{t('app.name')}</p>
        <h1 id="feature-title">{t(titleKey)}</h1>
        <p className="os-feature-placeholder__description">{t(descriptionKey)}</p>
        <NavLink className="os-feature-placeholder__link" to="/">
          {t('common.backToDashboard')}
        </NavLink>
      </section>
    </main>
  )
}
