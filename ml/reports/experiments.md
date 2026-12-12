# Experiment results (held-out test set, 79 students)

Fail recall = share of the failing students that the model catches.

## A. All 20 features (served model)

| Model | Accuracy | F1 (pass) | Fail recall | ROC-AUC | CV F1 (mean ± std) |
|---|---:|---:|---:|---:|---:|
| Logistic Regression | 0.873 | 0.900 | 0.923 | 0.951 | 0.933 ± 0.020 |
| Random Forest | 0.873 | 0.900 | 0.923 | 0.946 | 0.941 ± 0.020 |
| Gradient Boosting | 0.899 | 0.922 | 0.923 | 0.926 | 0.946 ± 0.014 |

## B. Without G2 (19 features)

| Model | Accuracy | F1 (pass) | Fail recall | ROC-AUC | CV F1 (mean ± std) |
|---|---:|---:|---:|---:|---:|
| Logistic Regression | 0.797 | 0.846 | 0.731 | 0.891 | 0.899 ± 0.029 |
| Random Forest | 0.772 | 0.830 | 0.654 | 0.871 | 0.880 ± 0.029 |
| Gradient Boosting | 0.772 | 0.824 | 0.731 | 0.879 | 0.881 ± 0.030 |

## C. Without G1 and G2 (18 features, early warning)

| Model | Accuracy | F1 (pass) | Fail recall | ROC-AUC | CV F1 (mean ± std) |
|---|---:|---:|---:|---:|---:|
| Logistic Regression | 0.658 | 0.773 | 0.231 | 0.632 | 0.793 ± 0.023 |
| Random Forest | 0.658 | 0.765 | 0.308 | 0.626 | 0.805 ± 0.022 |
| Gradient Boosting | 0.658 | 0.761 | 0.346 | 0.597 | 0.806 ± 0.032 |

## D. 20 features + engineered (G_avg, G_trend, alc_total)

| Model | Accuracy | F1 (pass) | Fail recall | ROC-AUC | CV F1 (mean ± std) |
|---|---:|---:|---:|---:|---:|
| Logistic Regression | 0.873 | 0.900 | 0.923 | 0.954 | 0.937 ± 0.016 |
| Random Forest | 0.873 | 0.902 | 0.885 | 0.952 | 0.941 ± 0.018 |
| Gradient Boosting | 0.873 | 0.902 | 0.885 | 0.940 | 0.936 ± 0.018 |

## E. Without G1 and G2, class_weight=balanced

| Model | Accuracy | F1 (pass) | Fail recall | ROC-AUC | CV F1 (mean ± std) |
|---|---:|---:|---:|---:|---:|
| Logistic Regression (balanced) | 0.683 | 0.771 | 0.462 | 0.643 | 0.739 ± 0.055 |
| Random Forest (balanced) | 0.671 | 0.780 | 0.269 | 0.643 | 0.812 ± 0.017 |
