import * as yup from 'yup'

export const initialRegistrationValues = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
}

const passwordMessage =
  'Use 8+ characters with uppercase, lowercase, a number, and a symbol.'

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export function validateManually(values) {
  const errors = {}

  if (!values.name.trim()) errors.name = 'Name is required.'

  if (!values.email) {
    errors.email = 'Email is required.'
  } else if (!emailPattern.test(values.email)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!values.password) {
    errors.password = 'Password is required.'
  } else if (!passwordPattern.test(values.password)) {
    errors.password = passwordMessage
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.'
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return errors
}

const registrationSchema = yup.object({
  name: yup.string().trim().required('Name is required.'),
  email: yup.string().email('Enter a valid email address.').required('Email is required.'),
  password: yup
    .string()
    .matches(passwordPattern, passwordMessage)
    .required('Password is required.'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords do not match.')
    .required('Please confirm your password.'),
})

export async function validateWithYup(values) {
  try {
    await registrationSchema.validate(values, { abortEarly: false })
    return {}
  } catch (error) {
    return (error.inner || []).reduce((errors, item) => {
      if (item.path) {
        errors[item.path] = item.message
      }
      return errors
    }, {})
  }
}
