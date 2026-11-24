import { useId, useState } from 'react'
import {
  initialRegistrationValues,
  validateManually,
  validateWithYup,
} from './validation.js'

function RegistrationForm({ validationMode }) {
  const formId = useId()
  const [formData, setFormData] = useState(initialRegistrationValues)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')
  const isYupMode = validationMode === 'yup'

  const errorId = (field) => `${formId}-${field}-error`

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((currentValues) => ({ ...currentValues, [name]: value }))
    setErrors((currentErrors) => ({ ...currentErrors, [name]: undefined }))
    setStatus('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const validationErrors = isYupMode
      ? await validateWithYup(formData)
      : validateManually(formData)

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      setStatus('Please review the highlighted fields and try again.')
      return
    }

    setErrors({})
    setStatus(`Thanks, ${formData.name}. Your client-side form is valid.`)
    console.info('Registration form submitted:', {
      name: formData.name,
      email: formData.email,
    })
  }

  const inputDescription = (field) =>
    errors[field] ? { 'aria-describedby': errorId(field), 'aria-invalid': true } : {}

  return (
    <form className="registration-form" noValidate onSubmit={handleSubmit}>
      <div className="registration-form__intro">
        <span className="form-chip">{isYupMode ? 'Yup validation' : 'Manual validation'}</span>
        <p>
          {isYupMode
            ? 'This version validates the same fields with the existing Yup integration.'
            : 'This version keeps the original hand-written validation flow.'}
        </p>
      </div>

      <div className="form-grid">
        <label className="form-field" htmlFor={`${formId}-name`}>
          <span>Name</span>
          <input
            id={`${formId}-name`}
            name="name"
            type="text"
            value={formData.name}
            onChange={handleChange}
            autoComplete="name"
            {...inputDescription('name')}
          />
          {errors.name && <small id={errorId('name')}>{errors.name}</small>}
        </label>

        <label className="form-field" htmlFor={`${formId}-email`}>
          <span>Email</span>
          <input
            id={`${formId}-email`}
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            {...inputDescription('email')}
          />
          {errors.email && <small id={errorId('email')}>{errors.email}</small>}
        </label>

        <label className="form-field" htmlFor={`${formId}-password`}>
          <span>Password</span>
          <input
            id={`${formId}-password`}
            name="password"
            type="password"
            value={formData.password}
            onChange={handleChange}
            autoComplete="new-password"
            {...inputDescription('password')}
          />
          {errors.password && <small id={errorId('password')}>{errors.password}</small>}
        </label>

        <label className="form-field" htmlFor={`${formId}-confirmPassword`}>
          <span>Confirm password</span>
          <input
            id={`${formId}-confirmPassword`}
            name="confirmPassword"
            type="password"
            value={formData.confirmPassword}
            onChange={handleChange}
            autoComplete="new-password"
            {...inputDescription('confirmPassword')}
          />
          {errors.confirmPassword && (
            <small id={errorId('confirmPassword')}>{errors.confirmPassword}</small>
          )}
        </label>

      </div>

      <div className="registration-form__footer">
        <button className="button button--primary" type="submit">
          Validate form <span aria-hidden="true">→</span>
        </button>
        {status && (
          <p className="form-status" role="status">
            {status}
          </p>
        )}
      </div>
    </form>
  )
}

export default RegistrationForm
